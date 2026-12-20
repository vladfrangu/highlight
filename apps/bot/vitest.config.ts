import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
	resolve: {
		alias: [
			{ find: '#generated', replacement: resolve('src/lib/generated') },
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
		globals: true,
		coverage: {
			provider: 'v8',
			include: ['src/lib/**/*'],
			exclude: ['src/lib/generated/**'],
		},
	},
});
