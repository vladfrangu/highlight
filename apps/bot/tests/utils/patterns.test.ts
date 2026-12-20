import { existsSync } from 'node:fs';
import { createInlineCode } from '#utils/components';
import { LegalDocumentUrls, tryRegex } from '#utils/misc';
import {
	PatternKind,
	containsReservedMarker,
	decodePattern,
	encodeRegularExpression,
	encodeWord,
	hashPattern,
	tokenizeWords,
} from '#utils/patterns';

function matches(stored: string, content: string) {
	const [valid, regex] = tryRegex(stored);

	expect(valid).toBe(true);

	return regex!.test(content);
}

describe('encodeWord', () => {
	test('a plain word only matches as a whole word, ignoring casing', () => {
		const stored = encodeWord('vlad');

		expect(matches(stored, 'hi Vlad!')).toBe(true);
		expect(matches(stored, 'vladdy')).toBe(false);
		expect(matches(stored, 'xvlad')).toBe(false);
	});

	test('a case sensitive word requires the exact casing', () => {
		const stored = encodeWord('Vlad', true);

		expect(matches(stored, 'hi Vlad')).toBe(true);
		expect(matches(stored, 'hi vlad')).toBe(false);
	});

	test.each([
		['c++', 'I write c++ daily', true],
		['c++', 'c++', true],
		['c++', 'c++, mostly', true],
		['c++', 'c++x', false],
		['c++', 'abc++', false],
		['.net', 'I use .net here', true],
		['.net', 'asp.net', false],
		['.net', '.network', false],
		['a.b', 'axb', false],
		['two words', 'these two words match', true],
		['two words', 'two wordsmiths', false],
	])('word %p against %p should match: %p', (word, content, expected) => {
		expect(matches(encodeWord(word), content)).toBe(expected);
	});

	test.each(['vlad', 'c++', '.net', 'a\\b', 'two words', '(╯°□°)╯', 'b', 'bob'])(
		'word %p survives a round trip',
		(word) => {
			expect(decodePattern(encodeWord(word))).toMatchObject({
				kind: PatternKind.Word,
				value: word,
				caseSensitive: false,
			});
			expect(decodePattern(encodeWord(word, true)).caseSensitive).toBe(true);
		},
	);

	test('words stored before non-word boundaries existed still decode', () => {
		expect(decodePattern(String.raw`\bword\b$$HIGHLIGHT_WORD_MARKER$$`).value).toBe('word');
	});
});

describe('encodeRegularExpression', () => {
	test('the source is kept as is', () => {
		const source = String.raw`\bfoo\s+BAR\b`;

		expect(decodePattern(encodeRegularExpression(source))).toMatchObject({
			kind: PatternKind.RegularExpression,
			value: source,
			caseSensitive: false,
		});
		expect(decodePattern(encodeRegularExpression(source, true))).toMatchObject({
			value: source,
			caseSensitive: true,
		});
	});

	test('reserved markers are detected', () => {
		expect(containsReservedMarker('foo$$HIGHLIGHT_WORD_MARKER$$')).toBe(true);
		expect(containsReservedMarker('foo$$')).toBe(false);
	});
});

describe('tokenizeWords', () => {
	test.each([
		['hello there', ['hello', 'there']],
		['  hello   "two  words" there ', ['hello', 'two words', 'there']],
		['“smart quotes” ok', ['smart quotes', 'ok']],
		['', []],
	])('%p is split into %p', (input, expected) => {
		expect(tokenizeWords(input)).toStrictEqual(expected);
	});
});

describe('hashPattern', () => {
	test('is stable and fits in an autocomplete value', () => {
		expect(hashPattern('abc')).toBe(hashPattern('abc'));
		expect(hashPattern('abc')).not.toBe(hashPattern('abd'));
		expect(hashPattern('a'.repeat(5_000)).length).toBeLessThanOrEqual(100);
	});
});

describe('legal document links', () => {
	test.each(Object.values(LegalDocumentUrls))('%s points at a published file in docs/', (url) => {
		const path = url.split('/blob/main/')[1];

		expect(path).toMatch(/^docs\/[A-Z_]+\.md$/);
		expect(existsSync(new URL(`../../../../${path}`, import.meta.url))).toBe(true);
	});
});

describe('createInlineCode', () => {
	test.each([
		[String.raw`\bfo+\*_bar_\b`, '`' + String.raw`\bfo+\*_bar_\b` + '`'],
		['a`b', '`` a`b ``'],
		['`edge`', '`` `edge` ``'],
		['a``b```c', '`` a`\u200B`b`\u200B`\u200B`c ``'],
		['two\nlines', '`two lines`'],
	])('%p renders as %p', (input, expected) => {
		expect(createInlineCode(input)).toBe(expected);
	});
});
