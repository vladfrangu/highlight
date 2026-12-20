import process from 'node:process';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client.js';

/**
 * Creates the Prisma client every app uses. Only warnings and errors are logged, never queries
 */
export function createPrismaClient(connectionString = process.env.POSTGRES_URL) {
	return new PrismaClient({
		adapter: new PrismaPg({ connectionString }),
		errorFormat: 'pretty',
		log: [
			{ emit: 'stdout', level: 'warn' },
			{ emit: 'stdout', level: 'error' },
		],
	});
}
