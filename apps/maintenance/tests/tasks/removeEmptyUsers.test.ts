import { removeEmptyUsers } from '../../src/tasks/removeEmptyUsers.js';
import { guildId, useTestDatabase } from '../__shared__/database.js';

const prisma = useTestDatabase();
const now = new Date('2026-06-15T12:00:00.000Z');

async function remainingUsers() {
	const rows = await prisma.user.findMany({ orderBy: { id: 'asc' } });
	return rows.map((row) => row.id);
}

describe('removeEmptyUsers', () => {
	test('GIVEN a user with nothing left THEN deletes the row', async () => {
		await prisma.user.create({ data: { id: 'empty' } });

		await expect(removeEmptyUsers.run({ now, prisma })).resolves.toEqual({ deletedUsers: 1 });
		await expect(remainingUsers()).resolves.toEqual([]);
	});

	test.each([
		['a grace period', { gracePeriod: 60 }],
		['adult channel highlights enabled', { adultChannelHighlights: true }],
		['a notification style', { notificationStyle: 'LinkOnly' as const }],
		['failed direct message attempts', { directMessageFailedAttempts: 1 }],
		['a direct message cooldown', { directMessageCooldownExpiresAt: now }],
	])('GIVEN a user with %s THEN keeps the row', async (_, settings) => {
		await prisma.user.create({ data: { id: 'configured', ...settings } });

		await expect(removeEmptyUsers.run({ now, prisma })).resolves.toEqual({ deletedUsers: 0 });
		await expect(remainingUsers()).resolves.toEqual(['configured']);
	});

	test('GIVEN a user with a member row THEN keeps the row', async () => {
		await prisma.user.create({ data: { id: 'member', members: { create: { guildId } } } });

		await expect(removeEmptyUsers.run({ now, prisma })).resolves.toEqual({ deletedUsers: 0 });
		await expect(remainingUsers()).resolves.toEqual(['member']);
	});

	test('GIVEN a user with globally ignored users THEN keeps the row', async () => {
		await prisma.user.create({
			data: { id: 'ignorer', globallyIgnoredUsers: { create: { ignoredUserId: '20' } } },
		});

		await expect(removeEmptyUsers.run({ now, prisma })).resolves.toEqual({ deletedUsers: 0 });
		await expect(remainingUsers()).resolves.toEqual(['ignorer']);
	});

	test('GIVEN a user with an activity row THEN keeps the row', async () => {
		await prisma.user.create({
			data: { id: 'active', userActivity: { create: { guildId, channelId: '200', lastActiveAt: now } } },
		});

		await expect(removeEmptyUsers.run({ now, prisma })).resolves.toEqual({ deletedUsers: 0 });
		await expect(remainingUsers()).resolves.toEqual(['active']);
	});

	test('GIVEN an opted-out user with nothing else THEN keeps the row', async () => {
		await prisma.user.create({ data: { id: 'opted-out', optedOut: true, optedOutAt: now } });

		await expect(removeEmptyUsers.run({ now, prisma })).resolves.toEqual({ deletedUsers: 0 });
		await expect(remainingUsers()).resolves.toEqual(['opted-out']);
	});

	test('GIVEN a mix of users THEN only deletes the empty ones, and a second run deletes nothing', async () => {
		await prisma.user.createMany({
			data: [
				{ id: 'empty-1' },
				{ id: 'empty-2' },
				{ id: 'opted-out', optedOut: true },
				{ id: 'grace', gracePeriod: 5 },
			],
		});

		await expect(removeEmptyUsers.run({ now, prisma })).resolves.toEqual({ deletedUsers: 2 });
		await expect(removeEmptyUsers.run({ now, prisma })).resolves.toEqual({ deletedUsers: 0 });
		await expect(remainingUsers()).resolves.toEqual(['grace', 'opted-out']);
	});
});
