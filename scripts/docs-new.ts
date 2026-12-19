/**
 * Seeds a new dated version of a legal document from the latest one.
 *
 *   pnpm docs:new <terms-of-service|privacy-policy> [--date YYYY-MM-DD] [--effective YYYY-MM-DD]
 *
 * The effective date defaults to 14 days after the version date, or to the version date itself
 * for the first version. Legal or security changes may pass an earlier date explicitly.
 */

import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import {
	DOCUMENTS,
	addDays,
	fail,
	isDate,
	isDocumentName,
	listVersions,
	today,
	versionDir,
	writeChanges,
} from './lib/docs.ts';

const NOTICE_PERIOD_DAYS = 14;

const { positionals, values } = parseArgs({
	allowPositionals: true,
	options: { date: { type: 'string' }, effective: { type: 'string' } },
});

const document = positionals[0];
if (!document || !isDocumentName(document))
	fail(`Usage: pnpm docs:new <${DOCUMENTS.join('|')}> [--date] [--effective]`);

const version = values.date ?? today();
if (!isDate(version)) fail(`--date must be YYYY-MM-DD, got ${version}`);

const previous = listVersions(document).at(-1);
const effective = values.effective ?? (previous ? addDays(version, NOTICE_PERIOD_DAYS) : version);
if (!isDate(effective) || effective < version) fail(`--effective must be YYYY-MM-DD on or after ${version}`);

const target = versionDir(document, version);
if (existsSync(target)) fail(`${target} already exists`);

mkdirSync(target, { recursive: true });

if (previous) {
	copyFileSync(join(versionDir(document, previous), 'CONTENT.md'), join(target, 'CONTENT.md'));
} else {
	writeFileSync(join(target, 'CONTENT.md'), `# Highlight ${document}\n`);
}

writeFileSync(join(target, 'CHANGES.md'), writeChanges(effective, '- TODO: describe what changed'));

console.log(
	`Seeded ${target} (effective ${effective}). Edit CONTENT.md and CHANGES.md, then run pnpm docs:publish ${document}.`,
);
