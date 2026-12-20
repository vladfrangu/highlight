import { Buffer } from 'node:buffer';
import { AttachmentBuilder, FileBuilder } from 'discord.js';
import { collectUserData } from '#utils/db';
import { PatternKind, decodePatterns } from '#utils/patterns';

/**
 * Builds the JSON archive of everything stored about a user, ready to be attached to a Components v2 message.
 * `file` is the component that shows the attachment, `attachment` has to be sent in `files`.
 */
export async function createUserDataArchive(userId: string) {
	const data = await collectUserData(userId);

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

	const archive = {
		userId,
		generatedAt: new Date().toISOString(),
		settings: data.user
			? {
					optedOut: data.user.optedOut,
					optedOutAt: data.user.optedOutAt?.toISOString(),
					gracePeriodInSeconds: data.user.gracePeriod,
					adultChannelHighlights: data.user.adultChannelHighlights,
					// `null` means the server's style is followed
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

	const fileName = `highlight-data-${userId}.json`;

	return {
		attachment: new AttachmentBuilder(Buffer.from(JSON.stringify(archive, null, '\t')), { name: fileName }),
		file: new FileBuilder().setURL(`attachment://${fileName}`),
		serverCount: servers.length,
	};
}
