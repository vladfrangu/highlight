import { ACTIVITY_RETENTION_MS, purgeStaleActivity } from '../../src/tasks/purgeStaleActivity.js';
import { guildId, useTestDatabase } from '../__shared__/database.js';

const prisma = useTestDatabase();
const now = new Date('2026-06-15T12:00:00.000Z');
const userId = '10';

function daysAgo(offsetMs: number) {
	return new Date(now.getTime() - ACTIVITY_RETENTION_MS + offsetMs);
}

async function remainingChannels() {
	const rows = await prisma.userActivity.findMany({ orderBy: { channelId: 'asc' } });
	return rows.map((row) => row.channelId);
}

describe('purgeStaleActivity', () => {
	beforeEach(async () => {
		await prisma.user.create({ data: { id: userId } });
		await prisma.userActivity.createMany({
			data: [
				{ userId, guildId, channelId: 'just-under', lastActiveAt: daysAgo(1) },
				{ userId, guildId, channelId: 'exactly', lastActiveAt: daysAgo(0) },
				{ userId, guildId, channelId: 'just-over', lastActiveAt: daysAgo(-1) },
				{ userId, guildId, channelId: 'recent', lastActiveAt: now },
				{ userId, guildId, channelId: 'ancient', lastActiveAt: new Date('2020-01-01T00:00:00.000Z') },
			],
		});
	});

	test('GIVEN rows around the 30 day mark THEN only deletes the ones older than 30 days', async () => {
		await expect(purgeStaleActivity.run({ now, prisma })).resolves.toEqual({ deletedActivities: 2 });
		await expect(remainingChannels()).resolves.toEqual(['exactly', 'just-under', 'recent']);
	});

	test('GIVEN a second run THEN deletes nothing', async () => {
		await purgeStaleActivity.run({ now, prisma });

		await expect(purgeStaleActivity.run({ now, prisma })).resolves.toEqual({ deletedActivities: 0 });
		await expect(remainingChannels()).resolves.toEqual(['exactly', 'just-under', 'recent']);
	});

	test('GIVEN purged activity THEN keeps the user and guild rows', async () => {
		await purgeStaleActivity.run({ now, prisma });

		await expect(prisma.user.count()).resolves.toBe(1);
		await expect(prisma.guild.count()).resolves.toBe(1);
	});
});
