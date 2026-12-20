import { ApplyOptions } from '@sapphire/decorators';
import { Listener } from '@sapphire/framework';
import { Time } from '@sapphire/timestamp';
import type { DiscordAPIError, Message } from 'discord.js';
import {
	ActionRowBuilder,
	ButtonBuilder,
	ButtonStyle,
	Events,
	PermissionFlagsBits,
	RESTJSONErrorCodes,
	SeparatorSpacingSize,
	ThumbnailBuilder,
	TimestampStyles,
	bold,
	italic,
	time,
} from 'discord.js';
import { HighlightIgnoreCustomIdActions, HighlightIgnoreIdFactory } from '#customIds/highlight-ignore';
import type { Guild as GuildSetting, NotificationStyle } from '#generated/prisma/client';
import { fetchMembersForHighlight } from '#generated/prisma/sql';
import { WorkerType, type ParsedHighlightData } from '#types/WorkerTypes';
import {
	ComponentsV2Flags,
	createInfoContainer,
	createInlineCode,
	createSection,
	createSeparator,
	createText,
	truncate,
} from '#utils/components';
import type { EnsureArray } from '#utils/misc';
import { fromDatabaseNotificationStyle, resolveNotificationContents } from '#utils/notificationStyles';
import { excludeMessagesFromOptedOutAuthors, fetchOptedOutUserIds } from '#utils/optOut';
import { canMemberReadPrivateThread } from '#utils/privateThreadAccess';
import { UnknownUserTag, getUserTag } from '#utils/userTags';

// Text displays share a 4000 character budget per message, so the context and the highlighted message are capped
const HistorySnippetMaxLength = 300;
const HighlightedContentMaxLength = 1_500;

interface HistoryEntry {
	authorTag: string;
	createdAt: Date;
	snippet: string;
	url: string;
}

function createJumpButton(url: string, label?: string) {
	const button = new ButtonBuilder().setEmoji('👀').setStyle(ButtonStyle.Link).setURL(url);

	return label ? button.setLabel(label) : button;
}

type DBReturn = {
	adult_channel_highlights: boolean;
	direct_message_cooldown_expires_at: Date | null;
	direct_message_failed_attempts: number;
	globally_ignored_users: string[] | null;
	grace_period: number | null;
	last_active_at: Date | null;
	notification_style: NotificationStyle | null;
	opted_out: boolean;
	server_ignored_channels: string[] | null;
	server_ignored_users: string[] | null;
	user_id: string;
}[];

type MemberInfo = EnsureArray<DBReturn[number]>;
//   ^?

export const MessageDescription = {
	Embed: italic('Message has embeds'),
	Attachment: italic('Message has attachments'),
	Sticker: italic('Message has stickers'),
	Component: italic('Message has components'),
	Unknown: italic('Message has something unknown'),
};

@ApplyOptions<Listener.Options>({ event: Events.MessageCreate })
export class HighlightParser extends Listener<typeof Events.MessageCreate> {
	public override async run(message: Message) {
		// Step 1: check that the message was received in a guild
		if (!message.inGuild()) {
			return;
		}

		// Step 2.1: check if we have any content to parse (content !== '')
		if (message.content.length === 0) {
			return;
		}

		// Step 2.2: Check if the message was sent by a bot or webhook, and the channel allows bot messages to be parsed
		if (message.author.bot || message.webhookId || message.author.system) {
			const data = await this.container.prisma.channelWithBotParsing.findFirst({
				where: { channelId: message.channelId },
			});

			// If we don't have a DB entry for this channel, bot/webhook/system messages should be ignored
			if (data === null) {
				return;
			}
		}

		// Step 2.3: check if author opted out
		const optedOutUserIds = await fetchOptedOutUserIds([message.author.id]);

		if (optedOutUserIds.has(message.author.id)) {
			return;
		}

		// Step 3.1.1: Get results from highlight manager
		const [wordsResult, regularExpressionsResult] = await this.container.highlightManager.parseHighlight(message);

		// Step 3.1.2: If there are no results, then we don't need to do anything
		if (wordsResult.results.length === 0 && regularExpressionsResult.results.length === 0) {
			return;
		}

		// Step 3.1.3: Fetch the guild settings, as we will need them for the next steps
		const guildSettings = await this.container.prisma.guild.findFirstOrThrow({
			where: { guildId: message.guildId },
		});

		// Step 3.2.1: Get channel history if possible, for future processing
		const history = await this.fetchHistory(message, guildSettings);

		// Step 3.2.2: Prepare the promises that need to be executed for the results, ignoring multiple highlights
		const promises: Promise<unknown>[] = [];
		const handledMemberIds = new Set<string>();

		// Step 3.2.3: Fetch all database data for the highlighted members
		const allHighlightedMembers = new Set([...regularExpressionsResult.memberIds, ...wordsResult.memberIds]);
		const highlightedMembersFromDatabase = await this.fetchAllMembersFromDatabase(
			message.guildId,
			message.channelId,
			allHighlightedMembers,
		);

		// Step 3.2.3: Iterate over the regular expression results first and execute the steps per result
		for (const result of regularExpressionsResult.results) {
			if (handledMemberIds.has(result.memberId)) {
				continue;
			}

			handledMemberIds.add(result.memberId);

			promises.push(
				this.handleHighlight(
					message,
					guildSettings,
					history,
					result,
					highlightedMembersFromDatabase,
					WorkerType.RegularExpression,
				),
			);
		}

		// Step 3.2.4: Iterate over the words results second and execute the steps per result
		for (const result of wordsResult.results) {
			if (handledMemberIds.has(result.memberId)) {
				continue;
			}

			handledMemberIds.add(result.memberId);

			promises.push(
				this.handleHighlight(
					message,
					guildSettings,
					history,
					result,
					highlightedMembersFromDatabase,
					WorkerType.Word,
				),
			);
		}

		// Step 3.2.5: Wait for all promises to resolve
		await Promise.allSettled(promises);
	}

	private async fetchHistory(message: Message<true>, guildSettings: GuildSetting) {
		// Step 3.2.1: If the guild's style has no context, no recipient can get any, so we don't need to fetch the history
		if (!resolveNotificationContents(guildSettings.notificationStyle).context) {
			return [];
		}

		const me = await message.guild.members.fetchMe();

		// Step 3.2.2: If the bot can't read the channel history, then we can't get any context for the user
		if (!message.channel.permissionsFor(me, true).has(PermissionFlagsBits.ReadMessageHistory)) {
			return [];
		}

		// Step 3.2.3: Fetch the last 5 messages before the message that was sent
		const messages = (await message.channel.messages.fetch({ limit: 5, before: message.id })).reverse();

		// Step 3.2.4: Messages from users who opted out must never end up in someone else's notification
		const allowedMessages = await excludeMessagesFromOptedOutAuthors(messages.values());

		return allowedMessages.map((fetchedMessage) => this.resolveHistoryEntry(fetchedMessage));
	}

	private resolveHistoryEntry(message: Message): HistoryEntry {
		let snippet = '';

		if (message.content.length === 0) {
			// Order: embeds, attachments, stickers, components, ???
			if (message.embeds.length) {
				snippet = MessageDescription.Embed;
			} else if (message.attachments.size) {
				snippet = MessageDescription.Attachment;
			} else if (message.stickers.size) {
				snippet = MessageDescription.Sticker;
			} else if (message.components.length) {
				snippet = MessageDescription.Component;
			} else {
				snippet = MessageDescription.Unknown;
			}
		} else if (message.content.length > HistorySnippetMaxLength) {
			snippet = italic("This message's content was too large.");
		} else {
			snippet = message.content;
		}

		// Whether the author is shown depends on the recipient, so that is decided when the notification is built
		return {
			authorTag: getUserTag(message.author),
			createdAt: message.createdAt,
			snippet,
			url: message.url,
		};
	}

	private async fetchAllMembersFromDatabase(guildId: string, channelId: string, members: Set<string>) {
		const data = await this.container.prisma.$queryRawTyped(
			fetchMembersForHighlight(channelId, [...members], guildId),
		);

		const result = new Map<string, MemberInfo>();

		for (const member of data) {
			const globallyIgnoredUsers = member.globally_ignored_users?.[0] ? member.globally_ignored_users : [];

			const serverIgnoredChannels = member.server_ignored_channels?.[0] ? member.server_ignored_channels : [];

			const serverIgnoredUsers = member.server_ignored_users?.[0] ? member.server_ignored_users : [];

			result.set(member.user_id, {
				adult_channel_highlights: member.adult_channel_highlights,
				globally_ignored_users: globallyIgnoredUsers,
				grace_period: member.grace_period,
				last_active_at: member.last_active_at,
				notification_style: fromDatabaseNotificationStyle(member.notification_style),
				opted_out: member.opted_out,
				server_ignored_channels: serverIgnoredChannels,
				server_ignored_users: serverIgnoredUsers,
				user_id: member.user_id,
				direct_message_failed_attempts: member.direct_message_failed_attempts,
				direct_message_cooldown_expires_at: member.direct_message_cooldown_expires_at,
			});
		}

		return result;
	}

	private async handleHighlight(
		messageThatTriggered: Message<true>,
		guildSettings: GuildSetting,
		channelHistory: HistoryEntry[],
		highlightResult: ParsedHighlightData,
		allHighlightedMembers: Map<string, MemberInfo>,
		workerType: WorkerType,
	) {
		const member = await messageThatTriggered.guild.members
			.fetch({ user: highlightResult.memberId })
			.catch(() => null);

		const logParams = {
			memberId: highlightResult.memberId,
			channelId: messageThatTriggered.channelId,
			guildId: messageThatTriggered.guildId,
		};

		if (!member) {
			this.container.logger.debug(`Failed to find member in guild to send highlight`, logParams);

			return;
		}

		// Step 1. Ensure the member that should be highlighted can see the channel
		if (!messageThatTriggered.channel.permissionsFor(member, true).has(PermissionFlagsBits.ViewChannel)) {
			this.container.logger.debug(`Member can't see channel, will not highlight`, logParams);
			return;
		}

		// Step 2. Ensure the user wasn't mentioned in the message, or the message isn't in reply to the user
		if (
			messageThatTriggered.mentions.users.has(highlightResult.memberId) ||
			messageThatTriggered.mentions.repliedUser?.id === highlightResult.memberId
		) {
			this.container.logger.debug(`Member was mentioned in message or was replied to, will not highlight`, {
				...logParams,
				messageId: messageThatTriggered.id,
			});
			return;
		}

		const databaseMember = this.getMemberWithUserFromDatabase(allHighlightedMembers, member.id);

		// Step 3.1. Ensure the member that should be highlighted isn't on a DM cooldown
		if (
			databaseMember.direct_message_cooldown_expires_at &&
			Date.now() <= databaseMember.direct_message_cooldown_expires_at.getTime()
		) {
			this.container.logger.debug(
				`Member is still on DM cooldown for being unable to be reached out, will not highlight`,
				{
					...logParams,
					directMessageFailedAttempts: databaseMember.direct_message_failed_attempts,
					directMessageCooldownExpiresAt: databaseMember.direct_message_cooldown_expires_at.toISOString(),
				},
			);
			return;
		}

		// Step 3.2. Ensure the member that should be highlighted hasn't also opted out
		if (databaseMember.opted_out) {
			this.container.logger.debug(
				`Member who would've gotten highlighted has opted out, will not highlight`,
				logParams,
			);
			return;
		}

		let channelIsNsfw: boolean | null = null;

		if (messageThatTriggered.channel.isTextBased()) {
			// For threads, we need to check the parent channel instead
			if (messageThatTriggered.channel.isThread()) {
				channelIsNsfw = messageThatTriggered.channel.parent?.nsfw ?? false;
			} else {
				channelIsNsfw = messageThatTriggered.channel.nsfw;
			}
		}

		// Step 3.1. If channel is NSFW, ensure the user opted into getting highlights from NSFW channels
		if (channelIsNsfw && !databaseMember.adult_channel_highlights) {
			this.container.logger.debug(
				`Member has not opted into getting highlights from NSFW channels, will not highlight`,
				logParams,
			);
			return;
		}

		// Allow users to ignore just threads, and also their parent, if the message is in a thread
		const channelIdsToCheck: string[] = [messageThatTriggered.channelId];

		if (messageThatTriggered.channel.isThread()) {
			channelIdsToCheck.push(messageThatTriggered.channel.parentId ?? '');
		}

		// Step 4. Ensure the author of the message that should be highlighted for the member or the channel is not ignored
		if (
			databaseMember.server_ignored_users.includes(messageThatTriggered.author.id) ||
			channelIdsToCheck.some((channelId) => databaseMember.server_ignored_channels.includes(channelId)) ||
			databaseMember.globally_ignored_users.includes(messageThatTriggered.author.id)
		) {
			this.container.logger.debug(`Member has ignored message author or channel, will not highlight`, {
				...logParams,
				authorId: messageThatTriggered.author.id,
				channelIdsToCheck,
			});
			return;
		}

		// Step 5. Ensure the users highlight after afk delay in guild was passed
		if (
			databaseMember.grace_period && // If the user has a grace period set, there _might_ be a last active at too
			// Math is done based on message creation date
			databaseMember.last_active_at
		) {
			// Get the seconds difference between the message that triggered the highlight and the last activity of the user
			const timeDifference =
				(messageThatTriggered.createdTimestamp - databaseMember.last_active_at.getTime()) / 1_000;

			// If the difference is less than the grace period, then the user is still in grace period
			if (timeDifference < databaseMember.grace_period) {
				this.container.logger.debug(`Member is still in grace period in channel, will not highlight.`, {
					...logParams,
					timeDifference,
					gracePeriod: databaseMember.grace_period,
				});
				return;
			}
		}

		// Step 5.1. Ensure the member can read the thread if it is private. Checked last, as it may need an API call
		if (!(await canMemberReadPrivateThread(messageThatTriggered.channel, member))) {
			this.container.logger.debug(`Member can't read private thread, will not highlight`, logParams);
			return;
		}

		// Step 6. Build the notification from the stricter of the guild's and the member's style
		const contents = resolveNotificationContents(
			guildSettings.notificationStyle,
			databaseMember.notification_style,
		);
		const messageAuthorTag = contents.author ? getUserTag(messageThatTriggered.author) : UnknownUserTag;
		const jumpButton = createJumpButton(messageThatTriggered.url, 'Jump to message');

		const summary = [
			`## 🔔 Highlight in ${messageThatTriggered.guild.name}`,
			`- ${bold(workerType === WorkerType.Word ? 'Word' : 'Regular expression')}: ${createInlineCode(
				truncate(highlightResult.trigger, 500),
			)}`,
			// Link only leaves the author out entirely
			...(contents.linkOnly ? [] : [`- ${bold('Author')}: ${messageAuthorTag}`]),
			`- ${bold('Channel')}: ${messageThatTriggered.channel.toString()}`,
		];

		const container = createInfoContainer();

		// Step 6.1: The summary gets the author's avatar next to it when the author can be shown
		if (contents.linkOnly) {
			container.addSectionComponents(createSection(jumpButton, ...summary));
		} else if (contents.author) {
			container.addSectionComponents(
				createSection(
					new ThumbnailBuilder()
						.setURL(messageThatTriggered.author.displayAvatarURL({ size: 128 }))
						.setDescription(`${messageAuthorTag}'s avatar`),
					...summary,
				),
			);
		} else {
			container.addTextDisplayComponents(createText(...summary));
		}

		// Step 6.2. Regardless of the style, if the member that got highlighted cannot read the channel history, then they won't get extra context
		if (
			contents.context &&
			channelHistory.length &&
			messageThatTriggered.channel.permissionsFor(member, true).has(PermissionFlagsBits.ReadMessageHistory)
		) {
			container
				.addSeparatorComponents(createSeparator(SeparatorSpacingSize.Large))
				.addTextDisplayComponents(createText('### 💬 Context'));

			for (const { authorTag, createdAt, snippet, url } of channelHistory) {
				const title = `${time(createdAt, TimestampStyles.LongDateShortTime)} ${contents.author ? authorTag : UnknownUserTag}`;

				container
					.addSeparatorComponents(createSeparator())
					.addSectionComponents(createSection(createJumpButton(url), `-# ${title}`, snippet));
			}
		}

		// Step 6.3: Add the highlighted message, set apart from the history with a larger gap and a jump button
		if (!contents.linkOnly) {
			container
				.addSeparatorComponents(createSeparator(SeparatorSpacingSize.Large))
				.addSectionComponents(
					createSection(
						jumpButton,
						`### 🔔 ${time(messageThatTriggered.createdAt, TimestampStyles.LongDateShortTime)} ${messageAuthorTag}`,
						truncate(highlightResult.parsedContent, HighlightedContentMaxLength),
					),
				);
		}

		// Step 6.4: Offer one-way ignore shortcuts. The user ones are left out when the author is hidden
		// Custom IDs reach the recipient, so the author's ID is only put in the buttons that ignore the author
		const ignoreButton = (action: HighlightIgnoreCustomIdActions, label: string, emoji: string) =>
			new ButtonBuilder()
				.setStyle(ButtonStyle.Secondary)
				.setLabel(label)
				.setEmoji(emoji)
				.setCustomId(
					HighlightIgnoreIdFactory.encodeId({
						action,
						guildId: messageThatTriggered.guildId,
						channelId: messageThatTriggered.channelId,
						userId: action === HighlightIgnoreCustomIdActions.Channel ? '' : messageThatTriggered.author.id,
					}).unwrap(),
				);

		const ignoreRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
			ignoreButton(HighlightIgnoreCustomIdActions.Channel, 'Ignore channel', '🔇'),
		);

		if (contents.author) {
			ignoreRow.addComponents(
				ignoreButton(HighlightIgnoreCustomIdActions.User, 'Ignore user here', '🙈'),
				ignoreButton(HighlightIgnoreCustomIdActions.UserGlobally, 'Ignore user globally', '🌐'),
			);
		}

		container.addSeparatorComponents(createSeparator()).addActionRowComponents(ignoreRow);

		// Step 7. Send the message
		try {
			await member.send({
				components: [container],
				flags: ComponentsV2Flags,
				allowedMentions: { parse: [] },
			});

			// We could message the user, so we can reset the cooldown
			await this.container.prisma.user
				.update({
					where: { id: highlightResult.memberId },
					data: {
						directMessageFailedAttempts: 0,
						directMessageCooldownExpiresAt: null,
					},
				})
				.catch(() => null);
		} catch (error) {
			const casted = error as DiscordAPIError;

			if (casted?.code === RESTJSONErrorCodes.CannotSendMessagesToThisUser) {
				this.container.logger.warn(
					`Failed to send highlight notification due to bot being blocked or user having disabled DMs, will prolong expiration date for cooldown`,
					{
						...logParams,
						directMessageFailedAttempts: databaseMember.direct_message_failed_attempts,
					},
				);

				await this.container.prisma.user
					.upsert({
						where: { id: highlightResult.memberId },
						update: {
							directMessageCooldownExpiresAt: new Date(
								Date.now() + Time.Day * 2 ** databaseMember.direct_message_failed_attempts,
							),
							directMessageFailedAttempts: {
								increment: 1,
							},
						},
						create: {
							id: highlightResult.memberId,
							directMessageCooldownExpiresAt: new Date(Date.now() + Time.Day),
							directMessageFailedAttempts: 1,
						},
					})
					.catch(() => null);
			} else {
				this.container.logger.error(
					`Failed to send highlight notification due to an unknown error`,
					logParams,
					error,
				);
			}
		}
	}

	/**
	 * Gets member data from the database fetch even if the member never interacted with the bot.
	 */
	private getMemberWithUserFromDatabase(fetchedMembers: Map<string, MemberInfo>, memberId: string): MemberInfo {
		const entry = fetchedMembers.get(memberId);

		if (entry) {
			return entry;
		}

		return {
			adult_channel_highlights: false,
			globally_ignored_users: [],
			grace_period: null,
			last_active_at: null,
			notification_style: null,
			opted_out: false,
			server_ignored_channels: [],
			server_ignored_users: [],
			user_id: memberId,
			direct_message_failed_attempts: 0,
			direct_message_cooldown_expires_at: null,
		};
	}
}
