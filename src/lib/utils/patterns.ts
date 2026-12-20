import { createHash } from 'node:crypto';
import { createInlineCode, truncate } from '#utils/components';
import { RegularExpressionCaseSensitiveMatch, RegularExpressionWordMarker } from '#utils/misc';

export const enum PatternKind {
	Word,
	RegularExpression,
}

export interface DecodedPattern {
	caseSensitive: boolean;
	kind: PatternKind;
	/**
	 * The string as it is stored in the database
	 */
	stored: string;
	/**
	 * What the user typed: the word or phrase, or the regular expression source
	 */
	value: string;
}

const MarkerPrefix = '$$HIGHLIGHT_';

const asciiWordCharacter = /\w/;

export function escapeRegularExpression(input: string) {
	return input.replaceAll(/[$()*+.?[\\\]^{|}]/g, String.raw`\$&`);
}

/**
 * `\b` only matches next to a word character, so a word like `c++` could never match with `\b` on its right side.
 * On an edge that is not a word character we use `\B`, which matches when the neighbour is not a word character either.
 */
function boundaryFor(edgeCharacter: string) {
	return asciiWordCharacter.test(edgeCharacter) ? String.raw`\b` : String.raw`\B`;
}

export function encodeWord(word: string, caseSensitive = false) {
	return [
		boundaryFor(word.at(0)!),
		escapeRegularExpression(word),
		boundaryFor(word.at(-1)!),
		RegularExpressionWordMarker,
		caseSensitive ? RegularExpressionCaseSensitiveMatch : '',
	].join('');
}

export function encodeRegularExpression(source: string, caseSensitive = false) {
	return `${source}${caseSensitive ? RegularExpressionCaseSensitiveMatch : ''}`;
}

/**
 * Users cannot store the internal markers themselves, they would change how the pattern is treated
 */
export function containsReservedMarker(input: string) {
	return input.includes(MarkerPrefix);
}

export function decodePattern(stored: string): DecodedPattern {
	const caseSensitive = stored.includes(RegularExpressionCaseSensitiveMatch);
	const isWord = stored.includes(RegularExpressionWordMarker);

	let value = stored.replace(RegularExpressionCaseSensitiveMatch, '').replace(RegularExpressionWordMarker, '');

	if (isWord) {
		value = value
			.replace(/^\\b/i, '')
			.replace(/\\b$/i, '')
			.replaceAll(/\\(?<escaped>.)/g, '$<escaped>');
	}

	return { caseSensitive, kind: isWord ? PatternKind.Word : PatternKind.RegularExpression, stored, value };
}

export function decodePatterns(stored: string[], kind: PatternKind) {
	return stored.map(decodePattern).filter((pattern) => pattern.kind === kind);
}

/**
 * Splits `hello "two words" there` into `['hello', 'two words', 'there']`
 */
export function tokenizeWords(input: string) {
	const tokens: string[] = [];

	for (const match of input.matchAll(/["“”](?<phrase>[^"“”]+)["“”]|(?<word>\S+)/g)) {
		const token = (match.groups!.phrase ?? match.groups!.word).trim().replaceAll(/\s+/g, ' ');

		if (token.length) {
			tokens.push(token);
		}
	}

	return tokens;
}

/**
 * A short, stable identifier for a stored pattern, for places that cannot hold the full string (custom IDs, autocomplete values)
 */
export function hashPattern(stored: string) {
	return `h:${createHash('sha256').update(stored).digest('hex').slice(0, 16)}`;
}

export function formatPattern({ value, caseSensitive }: Pick<DecodedPattern, 'caseSensitive' | 'value'>) {
	return `${createInlineCode(truncate(value, 500))}${caseSensitive ? ' (case sensitive)' : ''}`;
}
