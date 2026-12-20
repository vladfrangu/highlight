import { defineConfig } from 'vitest/config';
import { workspaceAliases } from '../../vitest.shared.ts';

export default defineConfig({
	resolve: { alias: workspaceAliases },
	test: {
		name: 'maintenance',
		globals: true,
		globalSetup: ['tests/__shared__/globalSetup.ts'],
		// Every file uses the same test database
		fileParallelism: false,
	},
});
