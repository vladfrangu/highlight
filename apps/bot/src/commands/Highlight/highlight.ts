import { ApplyOptions } from '@sapphire/decorators';
import { Subcommand, type SubcommandMappingArray } from '@sapphire/plugin-subcommands';
import { Duration, DurationFormatter, Time } from '@sapphire/time-utilities';
import {
	ActionRowBuilder,
	ButtonBuilder,
	ButtonStyle,
	InteractionContextType,
	TimestampStyles,
	bold,
	inlineCode,
	italic,
	quote,
	time,
} from 'discord.js';
import type { ContainerBuilder } from 'discord.js';
import { HighlightCommandCustomIdActions, HighlightCommandIdFactory } from '#customIds/highlight';
import type { NotificationStyle } from '#generated/prisma/client';
import { resolveCommandMention } from '#utils/commandMentions';
import {
	resolveReplyFlags,
	createErrorContainer,
	createHeading,
	createInfoContainer,
	createSeparator,
	createSuccessContainer,
	createText,
} from '#utils/components';
import { getDatabaseUser } from '#utils/db';
import { Emojis, PrivacyPolicyButton, SupportServerButton, TermsOfServiceButton, pluralize } from '#utils/misc';
import { NotificationStyleEntries, NotificationStyles, isNotificationStyle } from '#utils/notificationStyles';
import { createUserDataArchive } from '#utils/userData';

type Interaction = Subcommand.ChatInputCommandInteraction;

const MinimumGracePeriod = Time.Second;
const MaximumGracePeriod = Time.Day;

const durationFormatter = new DurationFormatter();

// The option value for following the server, stored as `null`
const FollowServerStyle = 'FollowServer';
const FollowServerStyleLabel = 'Follow the server';

@ApplyOptions<Subcommand.Options>({
	description: 'Control your Highlight settings, your data, and whether Highlight processes your messages',
	detailedDescription: [
		quote('Stop Highlight from reading your messages and from notifying you, or resume it:'),
		'',
		`${Emojis.ChatInputCommands} ${bold(inlineCode('/highlight opt-out'))} and ${bold(
			inlineCode('/highlight opt-in'),
		)}`,
		'',
		quote('Get a copy of everything Highlight stores about you, or delete it:'),
		'',
		`${Emojis.ChatInputCommands} ${bold(inlineCode('/highlight data request'))} and ${bold(
			inlineCode('/highlight data delete'),
		)}`,
		'',
		quote('Find the Terms of Service, the Privacy Policy and the support server:'),
		'',
		`${Emojis.ChatInputCommands} ${bold(inlineCode('/highlight info'))}`,
		'',
		quote('Only get highlighted after you have been away from a channel for a while:'),
		'',
		`${Emojis.ChatInputCommands} ${bold(inlineCode('/highlight grace-period set duration:<duration>'))}, ${bold(
			inlineCode('/highlight grace-period clear'),
		)} and ${bold(inlineCode('/highlight grace-period show'))}`,
		'',
		quote('Receive less in your notifications than a server allows, down to a link only:'),
		'',
		`${Emojis.ChatInputCommands} ${bold(inlineCode('/highlight notification-style set style:<style>'))} and ${bold(
			inlineCode('/highlight notification-style show'),
		)}`,
		'',
		quote('Check, and reset, the cooldown that applies when I cannot message you:'),
		'',
		`${Emojis.ChatInputCommands} ${bold(inlineCode('/highlight direct-message-cooldown'))}`,
		'',
		italic('This command is only available as a slash command.'),
	].join('\n'),
})
export class HighlightCommand extends Subcommand {
	public subcommandMappings: SubcommandMappingArray = [
		{ name: 'opt-out', chatInputRun: async (interaction: Interaction) => this.optOut(interaction) },
		{ name: 'opt-in', chatInputRun: async (interaction: Interaction) => this.optIn(interaction) },
		{ name: 'info', chatInputRun: async (interaction: Interaction) => this.info(interaction) },
		{
			name: 'direct-message-cooldown',
			chatInputRun: async (interaction: Interaction) => this.directMessageCooldown(interaction),
		},
		{
			name: 'data',
			type: 'group',
			entries: [
				{ name: 'request', chatInputRun: async (interaction: Interaction) => this.dataRequest(interaction) },
				{ name: 'delete', chatInputRun: async (interaction: Interaction) => this.dataDelete(interaction) },
			],
		},
		{
			name: 'grace-period',
			type: 'group',
			entries: [
				{ name: 'set', chatInputRun: async (interaction: Interaction) => this.gracePeriodSet(interaction) },
				{ name: 'clear', chatInputRun: async (interaction: Interaction) => this.gracePeriodClear(interaction) },
				{ name: 'show', chatInputRun: async (interaction: Interaction) => this.gracePeriodShow(interaction) },
			],
		},
		{
			name: 'notification-style',
			type: 'group',
			entries: [
				{
					name: 'set',
					preconditions: ['UserNotOptedOut'],
					chatInputRun: async (interaction: Interaction) => this.notificationStyleSet(interaction),
				},
				{
					name: 'show',
					preconditions: ['UserNotOptedOut'],
					chatInputRun: async (interaction: Interaction) => this.notificationStyleShow(interaction),
				},
			],
		},
	];

	public override registerApplicationCommands(registry: Subcommand.Registry) {
		registry.registerChatInputCommand((highlight) =>
			highlight
				.setName(this.name)
				.setDescription(this.description)
				// Everything here is a setting on the user, so it works in servers and in DMs
				.setContexts(InteractionContextType.Guild, InteractionContextType.BotDM)
				.addSubcommand((optOut) =>
					optOut
						.setName('opt-out')
						.setDescription('Stops Highlight from reading your messages and from notifying you'),
				)
				.addSubcommand((optIn) =>
					optIn.setName('opt-in').setDescription('Lets Highlight process your messages and notify you again'),
				)
				.addSubcommand((info) =>
					info
						.setName('info')
						.setDescription('Links to the Terms of Service, the Privacy Policy and the support server'),
				)
				.addSubcommand((cooldown) =>
					cooldown
						.setName('direct-message-cooldown')
						.setDescription('Shows the cooldown applied when Highlight could not message you'),
				)
				.addSubcommandGroup((data) =>
					data
						.setName('data')
						.setDescription('Request or delete the data Highlight stores about you')
						.addSubcommand((request) =>
							request
								.setName('request')
								.setDescription('Sends you a copy of everything Highlight stores about you'),
						)
						.addSubcommand((del) =>
							del.setName('delete').setDescription('Deletes everything Highlight stores about you'),
						),
				)
				.addSubcommandGroup((gracePeriod) =>
					gracePeriod
						.setName('grace-period')
						.setDescription('Only get highlighted after being away from a channel for a while')
						.addSubcommand((set) =>
							set
								.setName('set')
								.setDescription(
									'Sets how long you must be away from a channel before it highlights you',
								)
								.addStringOption((duration) =>
									duration
										.setName('duration')
										.setDescription('For example 30s, 5m or 1h. A plain number is read as seconds')
										.setRequired(true),
								),
						)
						.addSubcommand((clear) =>
							clear
								.setName('clear')
								.setDescription('Removes your grace period, so you are always highlighted'),
						)
						.addSubcommand((show) =>
							show.setName('show').setDescription('Shows your current grace period'),
						),
				)
				.addSubcommandGroup((notificationStyle) =>
					notificationStyle
						.setName('notification-style')
						.setDescription('Receive less in your notifications than a server allows')
						.addSubcommand((set) =>
							set
								.setName('set')
								.setDescription('Sets how much your notifications contain, in every server')
								.addStringOption((style) =>
									style
										.setName('style')
										.setDescription('A server that allows less than this still decides')
										.setRequired(true)
										.addChoices(
											{ name: FollowServerStyleLabel, value: FollowServerStyle },
											...NotificationStyleEntries.map(([value, { label }]) => ({
												name: label,
												value,
											})),
										),
								),
						)
						.addSubcommand((show) =>
							show.setName('show').setDescription('Shows your current notification style'),
						),
				),
		);
	}

	private async reply(interaction: Interaction, ...components: ContainerBuilder[]) {
		await interaction.reply({ components, flags: resolveReplyFlags(interaction) });
	}

	private async optOut(interaction: Interaction) {
		const { prisma } = this.container;
		const userId = interaction.user.id;
		const existing = await prisma.user.findUnique({ where: { id: userId } });

		if (existing?.optedOut) {
			await this.reply(
				interaction,
				createInfoContainer(
					`You already opted out on ${time(existing.optedOutAt!, TimestampStyles.LongDateShortTime)}.`,
					`Run ${resolveCommandMention(this.name, interaction.guildId, 'opt-in')} if you want to use Highlight again.`,
				),
			);

			return;
		}

		const optedOutAt = new Date();

		await prisma.$transaction([
			prisma.user.upsert({
				where: { id: userId },
				create: { id: userId, optedOut: true, optedOutAt },
				update: { optedOut: true, optedOutAt },
			}),
			// The activity records only exist to power the grace period, which no longer applies
			prisma.userActivity.deleteMany({ where: { userId } }),
		]);

		await this.reply(
			interaction,
			createSuccessContainer(
				createHeading('You have opted out'),
				[
					'What stops, in every server:',
					'- Highlight no longer reads your messages to notify other people.',
					'- Highlight no longer sends you notifications.',
					'',
					'What is kept:',
					'- Your words, regular expressions, ignore lists and settings, so opting back in restores them.',
					'- The fact that you opted out, and when.',
				].join('\n'),
			)
				.addSeparatorComponents(createSeparator())
				.addTextDisplayComponents(
					createText(
						`Opting out is a pause. To delete your data instead, run ${resolveCommandMention(
							this.name,
							interaction.guildId,
							'data delete',
						)}.`,
						`To use Highlight again, run ${resolveCommandMention(this.name, interaction.guildId, 'opt-in')}.`,
					),
				),
		);
	}

	private async optIn(interaction: Interaction) {
		const { prisma } = this.container;
		const userId = interaction.user.id;
		const existing = await prisma.user.findUnique({ where: { id: userId } });

		if (!existing?.optedOut) {
			await this.reply(interaction, createInfoContainer('You have not opted out, there is nothing to change.'));
			return;
		}

		await prisma.user.update({ where: { id: userId }, data: { optedOut: false, optedOutAt: null } });

		await this.reply(
			interaction,
			createSuccessContainer(
				createHeading('Welcome back'),
				'Highlight processes your messages again, and your words, regular expressions and settings work as they did before.',
			),
		);
	}

	private async info(interaction: Interaction) {
		await this.reply(
			interaction,
			createInfoContainer(
				createHeading('About Highlight'),
				[
					'Highlight sends you a direct message when someone says a word or pattern you follow, in a channel you can see.',
					'To do that it reads the messages posted in the servers it is in. It does not keep their text.',
					'',
					`- Stop it from reading your messages: ${resolveCommandMention(this.name, interaction.guildId, 'opt-out')}`,
					`- Get a copy of your data: ${resolveCommandMention(this.name, interaction.guildId, 'data request')}`,
					`- Delete your data: ${resolveCommandMention(this.name, interaction.guildId, 'data delete')}`,
				].join('\n'),
			).addActionRowComponents(
				new ActionRowBuilder<ButtonBuilder>().addComponents(
					TermsOfServiceButton,
					PrivacyPolicyButton,
					SupportServerButton,
				),
			),
		);
	}

	private async dataRequest(interaction: Interaction) {
		const { attachment, file, serverCount } = await createUserDataArchive(interaction.user.id);

		await interaction.reply({
			components: [
				createInfoContainer(
					createHeading('Your data'),
					`The attached file holds everything Highlight stores about you, across ${bold(
						inlineCode(`${serverCount}`),
					)} ${pluralize(serverCount, 'server', 'servers')}. Highlight never stores message text.`,
				).addFileComponents(file),
			],
			files: [attachment],
			flags: resolveReplyFlags(interaction),
		});
	}

	private async dataDelete(interaction: Interaction) {
		const userId = interaction.user.id;

		const button = (action: HighlightCommandCustomIdActions) =>
			new ButtonBuilder().setCustomId(HighlightCommandIdFactory.encodeId({ action, userId }).unwrap());

		await this.reply(
			interaction,
			createErrorContainer(
				createHeading('Delete your data?'),
				[
					'This removes, in every server and right away:',
					'- Your words and regular expressions.',
					'- Your server and global ignore lists.',
					'- Your settings, activity records and direct message cooldown.',
					'',
					'If you opted out, Highlight keeps your user ID, the opt-out and when it happened. Without that record it would start reading your messages again.',
					'',
					'When you confirm, you get a file with a copy of your data as it was right before the deletion.',
					'',
					bold('This cannot be undone.'),
				].join('\n'),
			).addActionRowComponents(
				new ActionRowBuilder<ButtonBuilder>().addComponents(
					button(HighlightCommandCustomIdActions.DataDeleteConfirm)
						.setLabel('Delete everything')
						.setStyle(ButtonStyle.Danger)
						.setEmoji('🗑️'),
					button(HighlightCommandCustomIdActions.DataDeleteCancel)
						.setLabel('Cancel')
						.setStyle(ButtonStyle.Secondary)
						.setEmoji('❌'),
				),
			),
		);
	}

	private async directMessageCooldown(interaction: Interaction) {
		const user = await getDatabaseUser(interaction.user.id);
		const expiresAt = user.directMessageCooldownExpiresAt;

		if (!expiresAt || expiresAt.getTime() <= Date.now()) {
			await this.reply(
				interaction,
				createInfoContainer(
					'You are not on a cooldown, I can message you when something highlights you.',
					'-# A cooldown starts when I fail to send you a direct message, and gets longer every time it happens in a row.',
				),
			);

			return;
		}

		const attempts = user.directMessageFailedAttempts;

		await this.reply(
			interaction,
			createInfoContainer(
				createHeading('You are on a cooldown'),
				[
					`I could not send you a direct message ${bold(inlineCode(`${attempts}`))} ${pluralize(
						attempts,
						'time',
						'times',
					)} in a row, so I stopped trying until ${time(expiresAt, TimestampStyles.LongDateShortTime)} (${time(
						expiresAt,
						TimestampStyles.RelativeTime,
					)}).`,
					'',
					'Make sure you allow direct messages from members of the servers we share and that you have not blocked me, then reset the cooldown.',
				].join('\n'),
			).addActionRowComponents(
				new ActionRowBuilder<ButtonBuilder>().addComponents(
					new ButtonBuilder()
						.setCustomId(
							HighlightCommandIdFactory.encodeId({
								action: HighlightCommandCustomIdActions.ResetDirectMessageCooldown,
								userId: interaction.user.id,
							}).unwrap(),
						)
						.setLabel('Reset cooldown')
						.setStyle(ButtonStyle.Primary)
						.setEmoji('🔄'),
				),
			),
		);
	}

	private async gracePeriodSet(interaction: Interaction) {
		const input = interaction.options.getString('duration', true).trim();
		const milliseconds = /^\d+$/.test(input) ? Number(input) * Time.Second : new Duration(input).offset;

		if (!Number.isFinite(milliseconds) || milliseconds < MinimumGracePeriod || milliseconds > MaximumGracePeriod) {
			await this.reply(
				interaction,
				createErrorContainer(
					`I could not understand that duration. Use something like ${inlineCode('30s')}, ${inlineCode(
						'5m',
					)} or ${inlineCode('1h')}, between 1 second and 1 day.`,
				),
			);

			return;
		}

		const gracePeriod = Math.round(milliseconds / Time.Second);
		const userId = interaction.user.id;

		await this.container.prisma.user.upsert({
			where: { id: userId },
			create: { id: userId, gracePeriod },
			update: { gracePeriod },
		});

		await this.reply(
			interaction,
			createSuccessContainer(
				`Your grace period is now ${bold(durationFormatter.format(gracePeriod * Time.Second))}.`,
				'-# A channel only highlights you once you have not sent a message or reacted there for that long.',
			),
		);
	}

	private async gracePeriodClear(interaction: Interaction) {
		const { prisma } = this.container;
		const userId = interaction.user.id;

		await prisma.$transaction([
			prisma.user.updateMany({ where: { id: userId }, data: { gracePeriod: null } }),
			// The activity records only exist to power the grace period
			prisma.userActivity.deleteMany({ where: { userId } }),
		]);

		await this.reply(
			interaction,
			createSuccessContainer('Your grace period was removed, you will always be highlighted right away.'),
		);
	}

	private async gracePeriodShow(interaction: Interaction) {
		const user = await this.container.prisma.user.findUnique({ where: { id: interaction.user.id } });

		await this.reply(
			interaction,
			createInfoContainer(
				user?.gracePeriod
					? `Your grace period is ${bold(durationFormatter.format(user.gracePeriod * Time.Second))}.`
					: 'You have no grace period, you are always highlighted right away.',
			),
		);
	}

	private async notificationStyleSet(interaction: Interaction) {
		const input = interaction.options.getString('style', true);

		if (input !== FollowServerStyle && !isNotificationStyle(input)) {
			await this.reply(interaction, createErrorContainer('That is not a notification style I know.'));
			return;
		}

		const notificationStyle = input === FollowServerStyle ? null : input;
		const userId = interaction.user.id;

		// Following the server is the default, so there is no need to create a row for it
		await (notificationStyle
			? this.container.prisma.user.upsert({
					where: { id: userId },
					create: { id: userId, notificationStyle },
					update: { notificationStyle },
				})
			: this.container.prisma.user.updateMany({ where: { id: userId }, data: { notificationStyle } }));

		await this.reply(
			interaction,
			createSuccessContainer(...this.describeNotificationStyle(notificationStyle, 'is now')),
		);
	}

	private async notificationStyleShow(interaction: Interaction) {
		const user = await this.container.prisma.user.findUnique({ where: { id: interaction.user.id } });

		await this.reply(
			interaction,
			createInfoContainer(...this.describeNotificationStyle(user?.notificationStyle ?? null, 'is')),
		);
	}

	private describeNotificationStyle(notificationStyle: NotificationStyle | null, verb: string) {
		if (!notificationStyle) {
			return [
				`Your notification style ${verb} ${bold(FollowServerStyleLabel)}.`,
				'-# Your notifications contain what each server allows.',
			];
		}

		const { label, description } = NotificationStyles[notificationStyle];

		return [
			`Your notification style ${verb} ${bold(label)}.`,
			italic(description),
			'-# This applies in every server. A server that allows less still decides, you never receive more than it allows.',
		];
	}
}
