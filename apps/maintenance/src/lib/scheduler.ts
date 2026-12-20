import { clearInterval, setInterval } from 'node:timers';
import type { PrismaClient } from '@highlight/database/client';

export interface TaskContext {
	now: Date;
	prisma: PrismaClient;
}

export interface MaintenanceTask {
	/**
	 * How long to wait between runs, in milliseconds
	 */
	intervalMs: number;
	name: string;
	/**
	 * Has to be idempotent. Returns row counts for the log, never IDs
	 */
	run(context: TaskContext): Promise<Record<string, number>>;
}

type LogMethod = (...values: readonly unknown[]) => void;

export interface SchedulerDependencies {
	logger: { error: LogMethod; info: LogMethod; warn: LogMethod };
	prisma: PrismaClient;
	reportError(taskName: string, error: unknown): Promise<unknown>;
}

/**
 * Runs a task once. Failures are logged and reported, never thrown, so one task cannot take down the others
 */
export async function runTask(task: MaintenanceTask, dependencies: SchedulerDependencies) {
	const { logger, prisma } = dependencies;

	try {
		const counts = await task.run({ now: new Date(), prisma });
		const summary = Object.entries(counts)
			.map(([key, value]) => `${key}=${value}`)
			.join(' ');

		logger.info(`[${task.name}] done ${summary}`);

		return true;
	} catch (error) {
		logger.error(`[${task.name}] failed`, error);

		try {
			await dependencies.reportError(task.name, error);
		} catch (reportingError) {
			logger.error(`[${task.name}] could not report the failure to the error webhook`, reportingError);
		}

		return false;
	}
}

/**
 * Runs every task now and then on its own interval
 */
export function startTasks(tasks: readonly MaintenanceTask[], dependencies: SchedulerDependencies) {
	const scheduled = tasks.map((task) => {
		let current: Promise<boolean> | null = null;

		const execute = async () => {
			const succeeded = await runTask(task, dependencies);
			current = null;

			return succeeded;
		};

		const tick = () => {
			if (current) {
				dependencies.logger.warn(`[${task.name}] skipped, the previous run has not finished`);
				return;
			}

			current = execute();
		};

		tick();

		return { timer: setInterval(tick, task.intervalMs), inFlight: async () => current };
	});

	return {
		/**
		 * Stops scheduling and waits for the runs in flight
		 */
		async stop() {
			for (const { timer } of scheduled) clearInterval(timer);
			await Promise.all(scheduled.map(async ({ inFlight }) => inFlight()));
		},
	};
}
