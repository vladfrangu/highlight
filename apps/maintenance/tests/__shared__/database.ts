import { createPrismaClient } from '@highlight/database';
import { inject } from 'vitest';

export const guildId = '100';

/**
 * Connects to the scratch database and empties it before every test
 */
export function useTestDatabase() {
	const prisma = createPrismaClient(inject('databaseUrl'));

	beforeEach(async () => {
		await prisma.$executeRawUnsafe('TRUNCATE users, guilds CASCADE');
		await prisma.guild.create({ data: { guildId } });
	});

	afterAll(async () => {
		await prisma.$disconnect();
	});

	return prisma;
}
