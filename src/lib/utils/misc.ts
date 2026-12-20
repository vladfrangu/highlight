import { readFile } from 'node:fs/promises';
import { envParseString } from '@skyra/env-utilities';
import {
	ButtonBuilder,
	ButtonStyle,
	Message,
	OAuth2Scopes,
	PermissionFlagsBits,
	PermissionsBitField,
} from 'discord.js';
import type { CommandInteraction, MessageComponentInteraction, InviteGenerationOptions } from 'discord.js';
import re2 from 're2';

export const rootDir = new URL('../../../', import.meta.url);
export const packageJsonFile = JSON.parse(await readFile(new URL('package.json', rootDir), 'utf8'));

export const supportServerInvite = envParseString('SUPPORT_SERVER_INVITE', 'https://discord.gg/C6D9bge');

export const SupportServerButton = new ButtonBuilder()
	.setStyle(ButtonStyle.Link)
	.setURL(supportServerInvite)
	.setLabel('Support server')
	.setEmoji({ name: '🆘' });

export const LegalDocumentUrls = {
	TermsOfService: 'https://github.com/vladfrangu/highlight/blob/main/docs/TERMS_OF_SERVICE.md',
	PrivacyPolicy: 'https://github.com/vladfrangu/highlight/blob/main/docs/PRIVACY_POLICY.md',
} as const;

export const TermsOfServiceButton = new ButtonBuilder()
	.setStyle(ButtonStyle.Link)
	.setURL(LegalDocumentUrls.TermsOfService)
	.setLabel('Terms of Service')
	.setEmoji({ name: '📜' });

export const PrivacyPolicyButton = new ButtonBuilder()
	.setStyle(ButtonStyle.Link)
	.setURL(LegalDocumentUrls.PrivacyPolicy)
	.setLabel('Privacy Policy')
	.setEmoji({ name: '🔒' });

export const inviteOptions: InviteGenerationOptions = {
	scopes: [OAuth2Scopes.Bot, OAuth2Scopes.ApplicationsCommands],
	permissions: new PermissionsBitField([
		PermissionFlagsBits.ViewChannel,
		PermissionFlagsBits.ReadMessageHistory,
		PermissionFlagsBits.SendMessages,
		PermissionFlagsBits.EmbedLinks,
	]),
};

export const InviteButton = new ButtonBuilder() //
	.setStyle(ButtonStyle.Link)
	.setLabel('Invite me')
	.setEmoji({ name: '🎉' });

export const RegularExpressionCaseSensitiveMatch = '$$HIGHLIGHT_CASE_SENSITIVE$$';

export const RegularExpressionWordMarker = '$$HIGHLIGHT_WORD_MARKER$$';

export function tryRegex(input: string): [boolean, re2 | null] {
	const caseSensitiveMatch = input.includes(RegularExpressionCaseSensitiveMatch);
	const wordMarker = input.includes(RegularExpressionWordMarker);

	const flags = caseSensitiveMatch ? 'g' : 'gi';

	let finalInput = input;

	if (wordMarker) {
		finalInput = finalInput.replace(RegularExpressionWordMarker, '');
	}

	if (caseSensitiveMatch) {
		finalInput = finalInput.replace(RegularExpressionCaseSensitiveMatch, '');
	}

	try {
		return [true, new re2(finalInput, flags)];
	} catch {
		return [false, null];
	}
}

export function pluralize(count: number, singular: string, plural: string) {
	return count === 1 ? singular : plural;
}

export const andList = new Intl.ListFormat('en-US', { type: 'conjunction', style: 'long' });

export const orList = new Intl.ListFormat('en-US', { type: 'disjunction', style: 'long' });

export const enum Emojis {
	ChatInputCommands = '<:chatinputcommands:955124528483283004>',
}

export const enum HelpDetailedDescriptionReplacers {
	UserMention = '{user_mention}',
}

export function resolveUserIdFromMessageOrInteraction(
	messageOrInteraction: CommandInteraction | Message | MessageComponentInteraction,
): string {
	return messageOrInteraction instanceof Message ? messageOrInteraction.author.id : messageOrInteraction.user.id;
}

export type EnsureArray<T> = { [K in keyof T]: T[K] extends any[] | null ? Exclude<T[K], null> : T[K] };
