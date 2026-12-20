/**
 * One-off import of the v2 RethinkDB `members` table into Postgres.
 *
 * Usage: node apps/bot/dist/scripts/importRethinkdb.js <members.json> [--dry-run]
 *
 * Rows that already exist are left alone, so running it twice changes nothing.
 */
import { readFile } from 'node:fs/promises';
import process from 'node:process';
import { loadEnv } from '@highlight/common/env';
import { createPrismaClient } from '@highlight/database';
import { tryRegex } from '#utils/misc';
import { containsReservedMarker, encodeRegularExpression, encodeWord } from '#utils/patterns';

interface LegacyMember {
	blacklist?: { channels?: string[]; users?: string[] };
	/**
	 * `guildId.userId`
	 */
	id: string;
	regularExpressions?: string[];
	words?: string[];
}

const snowflake = /^\d{17,20}$/;

const [file, ...flags] = process.argv.slice(2);
const dryRun = flags.includes('--dry-run');

if (!file) {
	console.error('Usage: importRethinkdb.js <members.json> [--dry-run]');
	process.exit(1);
}

const legacyMembers = JSON.parse(await readFile(file, 'utf8')) as LegacyMember[];

const members: { guildId: string; regularExpressions: string[]; userId: string }[] = [];
const ignoredUsers: { guildId: string; ignoredUserId: string; userId: string }[] = [];
const ignoredChannels: { guildId: string; ignoredChannelId: string; userId: string }[] = [];
const skipped = { emptyRows: 0, invalidIds: 0, invalidIgnores: 0, invalidPatterns: 0 };

for (const legacy of legacyMembers) {
	const [guildId, userId, ...rest] = legacy.id.split('.');

	if (rest.length || !snowflake.test(guildId) || !snowflake.test(userId ?? '')) {
		skipped.invalidIds++;
		continue;
	}

	const patterns = new Set<string>();

	// v2 matched both kinds case insensitively, which is what the encoders default to
	for (const raw of legacy.words ?? []) {
		const word = raw.trim().replaceAll(/\s+/g, ' ').toLowerCase();

		if (!word.length || containsReservedMarker(word)) {
			skipped.invalidPatterns++;
			continue;
		}

		patterns.add(encodeWord(word));
	}

	for (const source of legacy.regularExpressions ?? []) {
		if (!source.length || containsReservedMarker(source) || !tryRegex(source)[0]) {
			skipped.invalidPatterns++;
			continue;
		}

		patterns.add(encodeRegularExpression(source));
	}

	const users = [...new Set(legacy.blacklist?.users ?? [])];
	const channels = [...new Set(legacy.blacklist?.channels ?? [])];
	const validUsers = users.filter((id) => snowflake.test(id));
	const validChannels = channels.filter((id) => snowflake.test(id));
	skipped.invalidIgnores += users.length - validUsers.length + channels.length - validChannels.length;

	if (!patterns.size && !validUsers.length && !validChannels.length) {
		skipped.emptyRows++;
		continue;
	}

	members.push({ guildId, regularExpressions: [...patterns], userId });
	ignoredUsers.push(...validUsers.map((ignoredUserId) => ({ guildId, ignoredUserId, userId })));
	ignoredChannels.push(...validChannels.map((ignoredChannelId) => ({ guildId, ignoredChannelId, userId })));
}

const userIds = [...new Set(members.map((member) => member.userId))];
const guildIds = [...new Set(members.map((member) => member.guildId))];

console.log({
	read: legacyMembers.length,
	skipped,
	toImport: {
		guilds: guildIds.length,
		ignoredChannels: ignoredChannels.length,
		ignoredUsers: ignoredUsers.length,
		members: members.length,
		patterns: members.reduce((total, member) => total + member.regularExpressions.length, 0),
		users: userIds.length,
	},
});

if (dryRun) {
	console.log('Dry run, nothing written');
	process.exit(0);
}

loadEnv();

const prisma = createPrismaClient();

const created = await prisma.$transaction(async (tx) => ({
	users: (await tx.user.createMany({ data: userIds.map((id) => ({ id })), skipDuplicates: true })).count,
	guilds: (await tx.guild.createMany({ data: guildIds.map((guildId) => ({ guildId })), skipDuplicates: true })).count,
	members: (await tx.member.createMany({ data: members, skipDuplicates: true })).count,
	ignoredUsers: (await tx.guildIgnoredUser.createMany({ data: ignoredUsers, skipDuplicates: true })).count,
	ignoredChannels: (await tx.guildIgnoredChannel.createMany({ data: ignoredChannels, skipDuplicates: true })).count,
}));

console.log({ created });

await prisma.$disconnect();
