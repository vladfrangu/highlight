import { setup } from '@skyra/env-utilities';

declare module '@skyra/env-utilities' {
	interface Env {
		ERROR_WEBHOOK_URL: string;
		POSTGRES_URL: string;
	}
}

/**
 * Loads the `.env` file at the repository root, which every app shares
 */
export function loadEnv() {
	setup({ path: new URL('../../../.env', import.meta.url) });
}
