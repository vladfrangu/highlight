import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import process from 'node:process';
import { loadEnv } from '@highlight/common/env';
import { createPrismaClient } from '@highlight/database';
import type { TestProject } from 'vitest/node';

const TEST_DATABASE = 'highlight_maintenance_test';
// Matches docker-compose.yml and the CI service
const DEFAULT_URL = 'postgresql://postgres:root@localhost:5432/highlight?schema=public';

declare module 'vitest' {
	interface ProvidedContext {
		databaseUrl: string;
	}
}

/**
 * Creates a scratch database next to the configured one, so the tests never touch real rows
 */
export default async function setup(project: TestProject) {
	loadEnv();

	const baseUrl = process.env.POSTGRES_URL ?? DEFAULT_URL;
	const testUrl = new URL(baseUrl);
	testUrl.pathname = `/${TEST_DATABASE}`;

	const admin = createPrismaClient(baseUrl);

	try {
		await admin.$executeRawUnsafe(`DROP DATABASE IF EXISTS ${TEST_DATABASE} WITH (FORCE)`);
		await admin.$executeRawUnsafe(`CREATE DATABASE ${TEST_DATABASE}`);
	} catch (error) {
		await admin.$disconnect();
		throw new Error('The maintenance tests need a running Postgres, start one with `docker compose up -d`', {
			cause: error,
		});
	}

	execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
		cwd: join(import.meta.dirname, '../../../../packages/database'),
		env: { ...process.env, POSTGRES_URL: testUrl.href },
		stdio: 'pipe',
	});

	project.provide('databaseUrl', testUrl.href);

	return async () => {
		await admin.$executeRawUnsafe(`DROP DATABASE IF EXISTS ${TEST_DATABASE} WITH (FORCE)`);
		await admin.$disconnect();
	};
}
