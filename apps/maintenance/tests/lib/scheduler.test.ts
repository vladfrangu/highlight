import type { PrismaClient } from '@highlight/database/client';
import { startTasks, type MaintenanceTask, type SchedulerDependencies } from '../../src/lib/scheduler.js';

// Fake timers replace the globals, so the scheduler's `node:timers` imports are pointed at those
vi.mock('node:timers', () => ({
	clearInterval: (timer: NodeJS.Timeout) => globalThis.clearInterval(timer),
	setInterval: (callback: () => void, delay: number) => globalThis.setInterval(callback, delay),
}));

function createDependencies(reportError = vi.fn(async () => undefined)) {
	return {
		logger: { error: vi.fn(), info: vi.fn(), warn: vi.fn() },
		// The tasks in this file never touch the database
		prisma: {} as PrismaClient,
		reportError,
	} satisfies SchedulerDependencies;
}

function createTask(name: string, implementation: MaintenanceTask['run'], intervalMs = 1_000) {
	const run = vi.fn(implementation);
	const task: MaintenanceTask = { name, intervalMs, run };

	return { run, task };
}

describe('startTasks', () => {
	beforeEach(() => {
		vi.useFakeTimers();
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	test('GIVEN a failing task THEN still runs the others and reports the failure', async () => {
		const error = new Error('boom');
		const before = createTask('before', async () => ({ deleted: 1 }));
		const failing = createTask('failing', async () => {
			throw error;
		});
		const after = createTask('after', async () => ({ deleted: 2 }));
		const dependencies = createDependencies();

		const scheduler = startTasks([before.task, failing.task, after.task], dependencies);
		await scheduler.stop();

		expect(before.run).toHaveBeenCalledTimes(1);
		expect(failing.run).toHaveBeenCalledTimes(1);
		expect(after.run).toHaveBeenCalledTimes(1);
		expect(dependencies.reportError).toHaveBeenCalledExactlyOnceWith('failing', error);
		expect(dependencies.logger.info).toHaveBeenCalledWith('[before] done deleted=1');
		expect(dependencies.logger.info).toHaveBeenCalledWith('[after] done deleted=2');
	});

	test('GIVEN a failing task THEN keeps running every task on later intervals', async () => {
		const failing = createTask('failing', async () => {
			throw new Error('boom');
		});
		const healthy = createTask('healthy', async () => ({ deleted: 0 }));
		const dependencies = createDependencies();

		const scheduler = startTasks([failing.task, healthy.task], dependencies);
		await vi.advanceTimersByTimeAsync(2_000);
		await scheduler.stop();

		expect(failing.run).toHaveBeenCalledTimes(3);
		expect(healthy.run).toHaveBeenCalledTimes(3);
		expect(dependencies.reportError).toHaveBeenCalledTimes(3);
	});

	test('GIVEN an error webhook that fails THEN the other tasks still run', async () => {
		const failing = createTask('failing', async () => {
			throw new Error('boom');
		});
		const healthy = createTask('healthy', async () => ({ deleted: 0 }));
		const dependencies = createDependencies(
			vi.fn(async () => {
				throw new Error('webhook down');
			}),
		);

		const scheduler = startTasks([failing.task, healthy.task], dependencies);
		await scheduler.stop();

		expect(healthy.run).toHaveBeenCalledTimes(1);
		expect(dependencies.logger.error).toHaveBeenCalledTimes(2);
	});

	test('GIVEN tasks with different intervals THEN each follows its own', async () => {
		const fast = createTask('fast', async () => ({}), 1_000);
		const slow = createTask('slow', async () => ({}), 3_000);

		const scheduler = startTasks([fast.task, slow.task], createDependencies());
		await vi.advanceTimersByTimeAsync(3_000);
		await scheduler.stop();

		expect(fast.run).toHaveBeenCalledTimes(4);
		expect(slow.run).toHaveBeenCalledTimes(2);
	});

	test('GIVEN a run that outlasts its interval THEN skips instead of overlapping', async () => {
		let finish!: () => void;
		const slow = createTask(
			'slow',
			async () =>
				new Promise((resolve) => {
					finish = () => resolve({});
				}),
		);
		const dependencies = createDependencies();

		const scheduler = startTasks([slow.task], dependencies);
		await vi.advanceTimersByTimeAsync(2_000);
		finish();
		await scheduler.stop();

		expect(slow.run).toHaveBeenCalledTimes(1);
		expect(dependencies.logger.warn).toHaveBeenCalledTimes(2);
	});

	test('GIVEN a stopped scheduler THEN no further runs happen', async () => {
		const task = createTask('task', async () => ({}));

		const scheduler = startTasks([task.task], createDependencies());
		await scheduler.stop();
		await vi.advanceTimersByTimeAsync(5_000);

		expect(task.run).toHaveBeenCalledTimes(1);
	});
});
