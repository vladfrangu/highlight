import process from 'node:process';
import { loadEnv } from '@highlight/common/env';
import { createLogger } from '@highlight/common/logger';
import { createPrismaClient } from '@highlight/database';
import { reportTaskError } from './lib/reportTaskError.js';
import { startTasks } from './lib/scheduler.js';
import { tasks } from './tasks/index.js';

loadEnv();

const logger = createLogger();
const prisma = createPrismaClient();

logger.info(`Starting ${tasks.length} maintenance tasks: ${tasks.map((task) => task.name).join(', ')}`);

const scheduler = startTasks(tasks, { logger, prisma, reportError: reportTaskError });

// Graceful shutdown
for (const event of [
	'SIGTERM', //
	'SIGINT',
] as const)
	process.once(event, async () => {
		logger.info(`${event} signal received, shutting down...`);
		await scheduler.stop();
		await prisma.$disconnect();
	});
