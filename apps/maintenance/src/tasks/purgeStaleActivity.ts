import { Time } from '@sapphire/time-utilities';
import type { MaintenanceTask } from '../lib/scheduler.js';

const INTERVAL_MS = Time.Hour;

/**
 * Privacy Policy section 3 ("Activity timestamps") promises that these rows go away after 30 days
 */
export const ACTIVITY_RETENTION_MS = Time.Day * 30;

export const purgeStaleActivity: MaintenanceTask = {
	name: 'purge-stale-activity',
	intervalMs: INTERVAL_MS,
	async run({ now, prisma }) {
		const { count } = await prisma.userActivity.deleteMany({
			where: { lastActiveAt: { lt: new Date(now.getTime() - ACTIVITY_RETENTION_MS) } },
		});

		return { deletedActivities: count };
	},
};
