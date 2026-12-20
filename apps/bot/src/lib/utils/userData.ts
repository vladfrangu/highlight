import { Buffer } from 'node:buffer';
import { AttachmentBuilder, FileBuilder } from 'discord.js';
import { collectUserData } from '#utils/db';
import { PatternKind, decodePatterns } from '#utils/patterns';

type UserData = Awaited<ReturnType<typeof collectUserData>>;

/**
 * Mirrors the shape of `T` with a description for each field, so a field cannot be added to the archive without one
 */
type SchemaOf<T> = [NonNullable<T>] extends [readonly (infer Entry)[]]
	? [Entry] extends [object]
		? { description: string; fields: FieldsOf<Entry> }
		: string
	: [NonNullable<T>] extends [Date]
		? string
		: [NonNullable<T>] extends [object]
			? { description: string; fields: FieldsOf<NonNullable<T>> }
			: string;

type FieldsOf<T> = { [Key in keyof T]-?: SchemaOf<T[Key]> };

const patternFields = {
	value: 'The text Highlight looks for',
	caseSensitive: 'Whether upper and lower case letters have to match exactly',
};

/**
 * Shipped inside the archive so the file explains itself
 */
const UserDataArchiveSchema: FieldsOf<ReturnType<typeof buildUserData>> = {
	userId: 'Your Discord user ID',
	generatedAt: 'When this file was created. Every date in this file is in UTC',
	settings: {
		description: 'Your settings, they apply in every server. null if Highlight stores none for you',
		fields: {
			optedOut:
				'Whether you opted out. While you are opted out, Highlight ignores your messages and does not notify you',
			optedOutAt: 'When you opted out. Missing if you are not opted out',
			gracePeriodInSeconds:
				'How long you have to be away from a channel before a highlight in it notifies you. null means you are always notified',
			adultChannelHighlights: 'Whether highlights from age-restricted channels notify you',
			notificationStyle:
				'How much of the message your notifications show. The stricter of this and the style of the server applies. null means you follow the server',
			directMessageFailedAttempts: 'How many notifications in a row Highlight could not deliver to you',
			directMessageCooldownExpiresAt:
				'Until when Highlight will not message you, because earlier notifications could not be delivered. null means no cooldown',
		},
	},
	globallyIgnoredUserIds: 'IDs of the users whose messages never highlight you, in any server',
	servers: {
		description: 'What you set up in each server',
		fields: {
			serverId: 'The ID of the server',
			words: { description: 'The words that highlight you in this server', fields: patternFields },
			regularExpressions: {
				description: 'The regular expressions that highlight you in this server',
				fields: patternFields,
			},
			ignoredUserIds: 'IDs of the users whose messages do not highlight you in this server',
			ignoredChannelIds: 'IDs of the channels where messages do not highlight you in this server',
		},
	},
	activity: {
		description:
			'The last time you were seen in a channel. Only recorded while you have a grace period, which needs it to work',
		fields: {
			serverId: 'The ID of the server the channel is in',
			channelId: 'The ID of the channel',
			lastActiveAt: 'When you were last active in the channel',
		},
	},
	botParsingChannelsYouAdded: {
		description: 'Channels where you allowed messages sent by bots to trigger highlights',
		fields: {
			serverId: 'The ID of the server the channel is in',
			channelId: 'The ID of the channel',
			addedAt: 'When you added the channel',
		},
	},
};

function buildUserData(userId: string, data: UserData) {
	const servers = data.members.map((member) => ({
		serverId: member.guildId,
		words: decodePatterns(member.regularExpressions, PatternKind.Word).map(({ value, caseSensitive }) => ({
			value,
			caseSensitive,
		})),
		regularExpressions: decodePatterns(member.regularExpressions, PatternKind.RegularExpression).map(
			({ value, caseSensitive }) => ({ value, caseSensitive }),
		),
		ignoredUserIds: data.ignoredUsers
			.filter((entry) => entry.guildId === member.guildId)
			.map((entry) => entry.ignoredUserId),
		ignoredChannelIds: data.ignoredChannels
			.filter((entry) => entry.guildId === member.guildId)
			.map((entry) => entry.ignoredChannelId),
	}));

	return {
		userId,
		generatedAt: new Date().toISOString(),
		settings: data.user
			? {
					optedOut: data.user.optedOut,
					optedOutAt: data.user.optedOutAt?.toISOString(),
					gracePeriodInSeconds: data.user.gracePeriod,
					adultChannelHighlights: data.user.adultChannelHighlights,
					notificationStyle: data.user.notificationStyle,
					directMessageFailedAttempts: data.user.directMessageFailedAttempts,
					directMessageCooldownExpiresAt: data.user.directMessageCooldownExpiresAt,
				}
			: null,
		globallyIgnoredUserIds: data.user?.globallyIgnoredUsers.map((entry) => entry.ignoredUserId) ?? [],
		servers,
		activity: data.activity.map((entry) => ({
			serverId: entry.guildId,
			channelId: entry.channelId,
			lastActiveAt: entry.lastActiveAt.toISOString(),
		})),
		botParsingChannelsYouAdded: data.botParsingChannels.map((entry) => ({
			serverId: entry.guildId,
			channelId: entry.channelId,
			addedAt: entry.addedAt.toISOString(),
		})),
	};
}

/**
 * Builds the JSON archive of everything stored about a user, ready to be attached to a Components v2 message.
 * `file` is the component that shows the attachment, `attachment` has to be sent in `files`.
 */
export async function createUserDataArchive(userId: string) {
	const data = buildUserData(userId, await collectUserData(userId));
	// The schema goes first, so it is read before the data it describes
	const archive = { schema: UserDataArchiveSchema, ...data };

	const fileName = `highlight-data-${userId}.json`;

	return {
		attachment: new AttachmentBuilder(Buffer.from(JSON.stringify(archive, null, '\t')), { name: fileName }),
		file: new FileBuilder().setURL(`attachment://${fileName}`),
		serverCount: data.servers.length,
	};
}
