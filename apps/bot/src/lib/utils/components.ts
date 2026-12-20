import {
	ButtonBuilder,
	ContainerBuilder,
	MessageFlags,
	SectionBuilder,
	SeparatorBuilder,
	SeparatorSpacingSize,
	TextDisplayBuilder,
	type MessageMentionOptions,
	type ThumbnailBuilder,
} from 'discord.js';

export const enum MessageColors {
	Info = 0x3669fa,
	Success = 0x43b581,
	Error = 0xcc0f16,
}

export const ComponentsV2Flags = MessageFlags.IsComponentsV2;

export const EphemeralComponentsV2Flags = MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral;

export function createContainer(color: MessageColors | null, ...text: string[]) {
	const container = new ContainerBuilder();

	if (color !== null) {
		container.setAccentColor(color);
	}

	for (const content of text) {
		container.addTextDisplayComponents(createText(content));
	}

	return container;
}

export function createColorlessContainer(...text: string[]) {
	return createContainer(null, ...text);
}

export function createInfoContainer(...text: string[]) {
	return createContainer(MessageColors.Info, ...text);
}

export function createErrorContainer(...text: string[]) {
	return createContainer(MessageColors.Error, ...text);
}

export function createSuccessContainer(...text: string[]) {
	return createContainer(MessageColors.Success, ...text);
}

export function createText(...lines: string[]) {
	return new TextDisplayBuilder().setContent(lines.join('\n'));
}

export function createSeparator(spacing: SeparatorSpacingSize = SeparatorSpacingSize.Small, divider = true) {
	return new SeparatorBuilder().setSpacing(spacing).setDivider(divider);
}

export function createSection(accessory: ButtonBuilder | ThumbnailBuilder, ...lines: string[]) {
	const section = new SectionBuilder().addTextDisplayComponents(createText(...lines));

	return accessory instanceof ButtonBuilder
		? section.setButtonAccessory(accessory)
		: section.setThumbnailAccessory(accessory);
}

export function createHeading(title: string, subtitle?: string) {
	return subtitle ? `## ${title}\n-# ${subtitle}` : `## ${title}`;
}

export function createSubheading(title: string) {
	return `### ${title}`;
}

export function truncate(content: string, maxLength: number) {
	return content.length > maxLength ? `${content.slice(0, maxLength - 1)}…` : content;
}

export const NoMentions = { parse: [], repliedUser: true } satisfies MessageMentionOptions;

export function createList(items: string[], maxItems = 100) {
	const shown = items.slice(0, maxItems).map((item) => `- ${item}`);
	const hidden = items.length - shown.length;

	return hidden > 0 ? [...shown, `-# …and ${hidden.toLocaleString()} more`] : shown;
}

/**
 * Like {@link createList}, but stops once the lines would no longer fit in the given amount of characters
 */
export function createBoundedList(items: string[], maxCharacters = 3_000) {
	const shown: string[] = [];
	let used = 0;

	for (const item of items) {
		const line = `- ${item}`;

		if (used + line.length + 1 > maxCharacters) {
			break;
		}

		shown.push(line);
		used += line.length + 1;
	}

	const hidden = items.length - shown.length;

	return hidden > 0 ? [...shown, `-# …and ${hidden.toLocaleString()} more`] : shown;
}

/**
 * Wraps user provided text, like a regular expression, in inline code so Discord shows it exactly as written.
 * Nothing inside inline code is parsed as markdown, so the only characters that need care are backticks and line breaks:
 * - line breaks would end the inline code, they are shown as spaces
 * - content with backticks is wrapped in double backticks, padded so a backtick at either end is not read as a delimiter
 * - a run of two or more backticks would close that wrapper, so a zero width space splits it up
 */
export function createInlineCode(content: string) {
	const singleLine = content.replaceAll(/\s*\n\s*/g, ' ');

	if (!singleLine.includes('`')) {
		return `\`${singleLine}\``;
	}

	return `\`\` ${singleLine.replaceAll(/`(?=`)/g, '`\u200B')} \`\``;
}

/**
 * Replies are only ephemeral in servers. In direct messages nobody else can see them,
 * and an ephemeral reply would disappear from the conversation.
 */
export function resolveReplyFlags(context: { guildId: string | null }) {
	return context.guildId ? EphemeralComponentsV2Flags : ComponentsV2Flags;
}
