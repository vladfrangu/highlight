import { join } from 'node:path';
import { defineConfig } from 'vitest/config';
import { workspaceAliases } from '../../vitest.shared.ts';

const resolve = (path: string) => join(import.meta.dirname, path);

export default defineConfig({
	resolve: {
		alias: [
			...workspaceAliases,
			{ find: '#generated', replacement: resolve('../../packages/database/src/generated') },
			{ find: '#internals', replacement: resolve('src/lib/internals') },
			{ find: '#hooks', replacement: resolve('src/lib/utils/hooks') },
			{ find: '#customIds', replacement: resolve('src/lib/structures/customIds') },
			{ find: '#structures', replacement: resolve('src/lib/structures') },
			{ find: '#setup', replacement: resolve('src/lib/utils/setup.ts') },
			{ find: '#types', replacement: resolve('src/lib/types') },
			{ find: '#utils', replacement: resolve('src/lib/utils') },
			{ find: '#workers', replacement: resolve('src/lib/workers') },
			{ find: '#test', replacement: resolve('tests/__shared__') },
		],
	},
	test: {
		name: 'bot',
		globals: true,
	},
});
