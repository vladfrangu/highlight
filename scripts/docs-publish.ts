/**
 * Publishes the latest dated version of a legal document to its top-level copy.
 *
 *   pnpm docs:publish <terms-of-service|privacy-policy> [--effective YYYY-MM-DD]
 *   pnpm docs:check    (same as --all --check: fails if a top-level copy is out of date)
 */

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import {
	DOCUMENTS,
	type DocumentName,
	fail,
	isDate,
	isDocumentName,
	listVersions,
	publishedFile,
	readChanges,
	render,
	versionDir,
	writeChanges,
} from './lib/docs.ts';

const { positionals, values } = parseArgs({
	allowPositionals: true,
	options: { all: { type: 'boolean' }, check: { type: 'boolean' }, effective: { type: 'string' } },
});
const check = values.check ?? false;

const documents = values.all ? [...DOCUMENTS] : positionals.filter(isDocumentName);
if (documents.length === 0) fail(`Usage: pnpm docs:publish <${DOCUMENTS.join('|')}> [--effective] | --all [--check]`);

if (values.effective !== undefined && (documents.length !== 1 || check)) {
	fail('--effective applies to exactly one document and cannot be combined with --check');
}

let outdated = 0;

for (const document of documents) {
	const version = listVersions(document).at(-1);
	if (!version) fail(`No dated versions found for ${document}; run pnpm docs:new ${document} first`);

	validate(document, version);

	if (values.effective !== undefined) {
		if (!isDate(values.effective) || values.effective < version) {
			fail(`--effective must be YYYY-MM-DD on or after ${version}`);
		}

		const { body } = readChanges(document, version);
		writeFileSync(join(versionDir(document, version), 'CHANGES.md'), writeChanges(values.effective, body));
	}

	const output = render(document, version);
	const target = publishedFile(document);

	if (check) {
		const current = existsSync(target) ? readFileSync(target, 'utf8') : '';
		if (current !== output) {
			outdated++;
			console.error(`${target} is out of date; run pnpm docs:publish ${document}`);
		}

		continue;
	}

	writeFileSync(target, output);
	console.log(`Published ${document} version ${version} to ${target}`);
}

if (outdated > 0) process.exit(1);

function validate(document: DocumentName, version: string) {
	const dir = versionDir(document, version);
	const content = readFileSync(join(dir, 'CONTENT.md'), 'utf8').trim();
	if (!content.startsWith('# ')) fail(`${dir}/CONTENT.md must start with a top-level heading`);

	const { effective, body } = readChanges(document, version);
	if (effective < version) fail(`${dir}/CHANGES.md has an effective date before the version date`);
	if (body.length === 0 || body.includes('TODO')) fail(`${dir}/CHANGES.md must describe what changed`);
}
