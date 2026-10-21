import { container } from '@sapphire/framework';
import {
	ButtonBuilder,
	ButtonStyle,
	ContainerBuilder,
	MessageFlags,
	MessageFlagsBitField,
	SectionBuilder,
	bold,
	hyperlink,
	inlineCode,
	type InteractionReplyOptions,
	type MessageCreateOptions,
	type MessageFlagsResolvable,
	type WebhookMessageEditOptions,
} from 'discord.js';
import { resolveCommandMention } from '#utils/commandMentions';
import { createInfoContainer, createSeparator, createText } from '#utils/components';
import { inviteOptions } from '#utils/misc';

export function createDeprecationNotice(
	commandName: string,
	reauthorizeUrl: string | null = null,
	guildId: string | null = null,
) {
	return createText(
		'# -# Did you know?',
		`-# Message based commands are ${bold('deprecated')}, and will be removed in the future.`,
		`-# You should use the ${resolveCommandMention(commandName, guildId)} slash command instead!`,
		...(reauthorizeUrl
			? [
					`-# If you don't see the slash commands popping up when you type ${bold(
						inlineCode(`/${commandName}`),
					)}, click the ${bold('Re-authorize')} button (or click ${bold(
						hyperlink('here', reauthorizeUrl),
					)}) and try again!`,
				]
			: []),
	);
}

export function createReauthorizeButton(reauthorizeUrl: string) {
	return new ButtonBuilder()
		.setStyle(ButtonStyle.Link)
		.setURL(reauthorizeUrl)
		.setLabel('Re-authorize')
		.setEmoji('🤖');
}

export function createDeprecationSection(commandName: string, reauthorizeUrl: string, guildId: string | null = null) {
	return new SectionBuilder()
		.addTextDisplayComponents(createDeprecationNotice(commandName, reauthorizeUrl, guildId))
		.setButtonAccessory(createReauthorizeButton(reauthorizeUrl));
}

type ReplyOptions = InteractionReplyOptions | MessageCreateOptions | WebhookMessageEditOptions;

/**
 * Appends the message command deprecation notice to a Components v2 payload.
 * The notice goes inside the last container when there is one, otherwise in a new one.
 */
export function withDeprecationWarningForMessageCommands<TOptions extends ReplyOptions>({
	options,
	commandName,
	receivedFromMessage,
	guildId,
}: {
	commandName: string;
	guildId: string | null;
	options: TOptions;
	receivedFromMessage: boolean;
}): TOptions {
	// If we didn't get it from messages, might as well not do anything
	if (!receivedFromMessage) {
		return options;
	}

	const invite = container.client.generateInvite({
		...inviteOptions,
		guild: guildId ?? undefined,
	});

	const notice = createDeprecationSection(commandName, invite, guildId);

	const components = [...(options.components ?? [])];
	const lastContainerIndex = components.findLastIndex((component) => component instanceof ContainerBuilder);

	if (lastContainerIndex === -1) {
		components.push(createInfoContainer().addSectionComponents(notice));
	} else {
		const original = components[lastContainerIndex] as ContainerBuilder;

		components[lastContainerIndex] = new ContainerBuilder(original.toJSON())
			.addSeparatorComponents(createSeparator())
			.addSectionComponents(notice);
	}

	// Messages cannot be ephemeral, and must always be flagged as Components v2
	const flags =
		(MessageFlagsBitField.resolve((options.flags ?? 0) as MessageFlagsResolvable) & ~MessageFlags.Ephemeral) |
		MessageFlags.IsComponentsV2;

	return { ...options, components, flags };
}
