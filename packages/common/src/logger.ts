import process from 'node:process';
import { LogLevel } from '@sapphire/framework';
import { Logger } from '@sapphire/plugin-logger';

const levels: Record<string, LogLevel> = {
	trace: LogLevel.Trace,
	debug: LogLevel.Debug,
	info: LogLevel.Info,
	warn: LogLevel.Warn,
	error: LogLevel.Error,
	fatal: LogLevel.Fatal,
	none: LogLevel.None,
};

/**
 * Reads the log level from `LOG_LEVEL`. Without it, processes under PM2 log at info and everything else at debug
 */
export function resolveLogLevel(): LogLevel {
	const raw = process.env.LOG_LEVEL?.toLowerCase();

	if (raw) {
		const level = levels[raw];
		if (level === undefined) {
			throw new RangeError(`LOG_LEVEL must be one of ${Object.keys(levels).join(', ')}, received "${raw}"`);
		}

		return level;
	}

	return Reflect.has(process.env, 'PM2_HOME') ? LogLevel.Info : LogLevel.Debug;
}

/**
 * Creates the logger for processes that do not run a Sapphire client
 */
export function createLogger() {
	return new Logger({ depth: 2, level: resolveLogLevel() });
}
