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
