import { join } from 'node:path';

const packagesDir = join(import.meta.dirname, 'packages');

/**
 * Points the workspace packages at their sources, so tests do not need a build first
 */
export const workspaceAliases = [
	{
		find: /^@highlight\/database\/(client|sql)$/,
		replacement: join(packagesDir, 'database/src/generated/prisma/$1.ts'),
	},
	{ find: /^@highlight\/database$/, replacement: join(packagesDir, 'database/src/index.ts') },
	{ find: /^@highlight\/common\/(.+)$/, replacement: join(packagesDir, 'common/src/$1.ts') },
];
