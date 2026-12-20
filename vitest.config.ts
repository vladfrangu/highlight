import { defineConfig } from 'vitest/config';

export default defineConfig({
	test: {
		projects: ['apps/*'],
		coverage: {
			provider: 'v8',
			include: ['apps/*/src/**/*', 'packages/*/src/**/*'],
			exclude: ['packages/database/src/generated/**'],
		},
	},
});
