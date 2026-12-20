import { container } from '@sapphire/framework';
import type { Member } from '#generated/prisma/client';
import { ensureUser, getMemberIgnores, upsertMember } from '#generated/prisma/sql';

export interface FullMember extends Member {
	ignoredChannels: string[];
	ignoredUsers: string[];
}

export async function getDatabaseMember(guildId: string, userId: string): Promise<FullMember> {
	const [_, [rawMember], [rawIgnored]] = await container.prisma.$transaction([
		container.prisma.$queryRawTyped(ensureUser(userId)),
		container.prisma.$queryRawTyped(upsertMember(guildId, userId)),
		container.prisma.$queryRawTyped(getMemberIgnores(userId, guildId)),
	]);

	let ignoredUsers: string[] = [];
	let ignoredChannels: string[] = [];

	if (rawIgnored.ignored_users?.[0]) {
		ignoredUsers = rawIgnored.ignored_users;
	}

	if (rawIgnored.ignored_channels?.[0]) {
		ignoredChannels = rawIgnored.ignored_channels;
	}

	return {
		guildId: rawMember.guild_id!,
		userId: rawMember.user_id!,
		regularExpressions: rawMember.regular_expressions ?? [],
		ignoredUsers,
		ignoredChannels,
	};
}

export async function getDatabaseUser(userId: string) {
	return container.prisma.user.upsert({
		where: { id: userId },
		create: { id: userId },
		update: {},
		include: { globallyIgnoredUsers: true },
	});
}

/**
 * Replaces everything that highlights a member in a server, and tells the workers about it
 */
export async function setMemberPatterns(guildId: string, userId: string, regularExpressions: string[]) {
	await container.prisma.member.update({
		where: { guildId_userId: { guildId, userId } },
		data: { regularExpressions },
	});

	await container.highlightManager.updateCacheForGuildID(guildId);
}

/**
 * Everything stored about a user, for a data request
 */
export async function collectUserData(userId: string) {
	const { prisma } = container;

	const [user, members, ignoredUsers, ignoredChannels, activity, botParsingChannels] = await prisma.$transaction([
		prisma.user.findUnique({ where: { id: userId }, include: { globallyIgnoredUsers: true } }),
		prisma.member.findMany({ where: { userId } }),
		prisma.guildIgnoredUser.findMany({ where: { userId } }),
		prisma.guildIgnoredChannel.findMany({ where: { userId } }),
		prisma.userActivity.findMany({ where: { userId } }),
		prisma.channelWithBotParsing.findMany({ where: { userId } }),
	]);

	return { user, members, ignoredUsers, ignoredChannels, activity, botParsingChannels };
}

/**
 * Deletes everything stored about a user. If they opted out, the opt-out record is kept,
 * otherwise we would start processing their messages again.
 */
export async function deleteUserData(userId: string) {
	const { prisma, highlightManager } = container;

	const [user, members] = await prisma.$transaction([
		prisma.user.findUnique({ where: { id: userId } }),
		prisma.member.findMany({ where: { userId }, select: { guildId: true, regularExpressions: true } }),
	]);

	await prisma.$transaction([
		// Ignored users and channels of each member are removed by the cascade
		prisma.member.deleteMany({ where: { userId } }),
		prisma.userActivity.deleteMany({ where: { userId } }),
		prisma.globalIgnoredUser.deleteMany({ where: { userId } }),
		user?.optedOut
			? prisma.user.update({
					where: { id: userId },
					data: {
						gracePeriod: null,
						adultChannelHighlights: false,
						notificationStyle: null,
						directMessageFailedAttempts: 0,
						directMessageCooldownExpiresAt: null,
					},
				})
			: prisma.user.deleteMany({ where: { id: userId } }),
	]);

	for (const member of members) {
		if (member.regularExpressions.length) {
			await highlightManager.updateCacheForGuildID(member.guildId);
		}
	}

	return { keptOptOutRecord: Boolean(user?.optedOut) };
}
