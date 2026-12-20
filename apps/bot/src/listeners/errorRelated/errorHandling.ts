/* eslint-disable n/callback-return,promise/prefer-await-to-callbacks */

import { randomUUID } from 'node:crypto';
import { useErrorWebhook } from '@highlight/common/useErrorWebhook';
import { ApplyOptions } from '@sapphire/decorators';
import { Events, Listener, UserError, container } from '@sapphire/framework';
import type {
	Args,
	Piece,
	Awaitable,
	ChatInputCommandErrorPayload,
	ContextMenuCommandErrorPayload,
	MessageCommandErrorPayload,
} from '@sapphire/framework';
import type {
	ChatInputSubcommandErrorPayload,
	MessageSubcommandErrorPayload,
	MessageSubcommandNoMatchContext,
} from '@sapphire/plugin-subcommands';
import { SubcommandPluginEvents } from '@sapphire/plugin-subcommands';
import {
	type Message,
	type PartialGroupDMChannel,
	bold,
	codeBlock,
	inlineCode,
	type InteractionReplyOptions,
	type MessageCreateOptions,
} from 'discord.js';
import { withDeprecationWarningForMessageCommands } from '#hooks/withDeprecationWarningForMessageCommands';
import {
	ComponentsV2Flags,
	EphemeralComponentsV2Flags,
	createErrorContainer,
	createHeading,
	createSection,
	createSeparator,
	createSubheading,
	createText,
	truncate,
} from '#utils/components';
import { SupportServerButton, orList, pluralize, supportServerInvite } from '#utils/misc';

@ApplyOptions<Listener.Options>({ name: 'MessageCommandError', event: Events.MessageCommandError })
export class MessageCommandError extends Listener<typeof Events.MessageCommandError> {
	public override async run(error: unknown, { message, command }: MessageCommandErrorPayload) {
		const maybeError = error as Error;

		await makeAndSendErrorMessage<MessageCreateOptions>(
			maybeError,
			async (options) =>
				(message.channel as Exclude<Message['channel'], PartialGroupDMChannel>).send(
					withDeprecationWarningForMessageCommands({
						commandName: command.name,
						guildId: message.guildId,
						receivedFromMessage: true,
						options: { ...options, flags: ComponentsV2Flags },
					}),
				),
			command,
		);
	}
}

@ApplyOptions<Listener.Options>({ name: 'ChatInputCommandError', event: Events.ChatInputCommandError })
export class ChatInputCommandError extends Listener<typeof Events.ChatInputCommandError> {
	public override async run(error: unknown, { interaction, command }: ChatInputCommandErrorPayload) {
		const maybeError = error as Error;

		await makeAndSendErrorMessage<InteractionReplyOptions>(
			maybeError,
			async (options) => {
				if (interaction.replied) {
					return interaction.followUp({ ...options, flags: EphemeralComponentsV2Flags });
				} else if (interaction.deferred) {
					return interaction.editReply({ ...options, flags: ComponentsV2Flags } as never);
				}

				return interaction.reply({ ...options, flags: EphemeralComponentsV2Flags });
			},
			command,
		);
	}
}

@ApplyOptions<Listener.Options>({ name: 'ContextMenuCommandError', event: Events.ContextMenuCommandError })
export class ContextMenuCommandError extends Listener<typeof Events.ContextMenuCommandError> {
	public override async run(error: unknown, { interaction, command }: ContextMenuCommandErrorPayload) {
		const maybeError = error as Error;

		await makeAndSendErrorMessage<InteractionReplyOptions>(
			maybeError,
			async (options) => {
				if (interaction.replied) {
					return interaction.followUp({ ...options, flags: EphemeralComponentsV2Flags });
				} else if (interaction.deferred) {
					return interaction.editReply({ ...options, flags: ComponentsV2Flags } as never);
				}

				return interaction.reply({ ...options, flags: EphemeralComponentsV2Flags });
			},
			command,
		);
	}
}

@ApplyOptions<Listener.Options>({
	name: 'MessageCommandSubcommandCommandError',
	event: SubcommandPluginEvents.MessageSubcommandError,
})
export class MessageCommandSubcommandCommandError extends Listener<
	typeof SubcommandPluginEvents.MessageSubcommandError
> {
	public override async run(error: unknown, { message, command }: MessageSubcommandErrorPayload) {
		const maybeError = error as Error;

		await makeAndSendErrorMessage<MessageCreateOptions>(
			maybeError,
			async (options) =>
				(message.channel as Exclude<Message['channel'], PartialGroupDMChannel>).send(
					withDeprecationWarningForMessageCommands({
						commandName: command.name,
						guildId: message.guildId,
						receivedFromMessage: true,
						options: { ...options, flags: ComponentsV2Flags },
					}),
				),
			command,
		);
	}
}

@ApplyOptions<Listener.Options>({
	name: 'ChatInputCommandSubcommandCommandError',
	event: SubcommandPluginEvents.ChatInputSubcommandError,
})
export class ChatInputCommandSubcommandCommandError extends Listener<
	typeof SubcommandPluginEvents.ChatInputSubcommandError
> {
	public override async run(error: unknown, { interaction, command }: ChatInputSubcommandErrorPayload) {
		const maybeError = error as Error;

		await makeAndSendErrorMessage<InteractionReplyOptions>(
			maybeError,
			async (options) => {
				if (interaction.replied) {
					return interaction.followUp({ ...options, flags: EphemeralComponentsV2Flags });
				} else if (interaction.deferred) {
					return interaction.editReply({ ...options, flags: ComponentsV2Flags } as never);
				}

				return interaction.reply({ ...options, flags: EphemeralComponentsV2Flags });
			},
			command,
		);
	}
}

// Overrides the built-in listener, which only logs the mismatch
@ApplyOptions<Listener.Options>({
	name: 'PluginMessageSubcommandNoMatch',
	event: SubcommandPluginEvents.MessageSubcommandNoMatch,
})
export class MessageSubcommandNoMatch extends Listener<typeof SubcommandPluginEvents.MessageSubcommandNoMatch> {
	public override async run(message: Message, _args: Args, ctx: MessageSubcommandNoMatchContext) {
		const { command } = ctx;
		const callback = async (options: MessageCreateOptions) =>
			(message.channel as Exclude<Message['channel'], PartialGroupDMChannel>).send(
				withDeprecationWarningForMessageCommands({
					commandName: command.name,
					guildId: message.guildId,
					receivedFromMessage: true,
					options: { ...options, flags: ComponentsV2Flags },
				}),
			);

		if (!command.supportsMessageCommands()) {
			// This command can strictly be ran via slash commands only!
			await callback({
				components: [createErrorContainer(`🤐 This command can only be ran via slash commands!`)],
			} as never);

			return;
		}

		const mappings = command.parsedSubcommandMappings;

		let foundMessageMapping = mappings.find(
			(mapping) =>
				(mapping.type === 'method' && mapping.name === ctx.possibleSubcommandGroupOrName) ||
				(mapping.type === 'group' &&
					mapping.entries.some((entry) => entry.name === ctx.possibleSubcommandName)),
		);

		if (foundMessageMapping?.type === 'group') {
			foundMessageMapping = foundMessageMapping.entries.find(
				(mapping) => mapping.type === 'method' && mapping.name === ctx.possibleSubcommandName,
			);
		}

		if (foundMessageMapping) {
			const errorUuid = randomUUID();

			await useErrorWebhook().send({
				content: `Encountered missing message command mapping for command ${inlineCode(
					command.name,
				)}, subcommand group ${inlineCode(`${ctx.possibleSubcommandGroupOrName}`)}, subcommand ${inlineCode(
					`${ctx.possibleSubcommandGroupOrName}`,
				)}.\n\nUUID: ${bold(inlineCode(errorUuid))}`,
			});

			await callback({
				components: [
					createErrorContainer().addSectionComponents(
						createSection(
							SupportServerButton,
							`😖 I seem to have forgotten to map the ${inlineCode(
								ctx.possibleSubcommandName ?? ctx.possibleSubcommandGroupOrName!,
							)} properly for you. Please report this error ID to my developer: ${bold(inlineCode(errorUuid))}!`,
						),
					),
				],
			} as never);

			return;
		}

		const actualSubcommandNames = mappings
			.map((entry) => bold(inlineCode(entry.name)))
			.sort((a, b) => a.localeCompare(b));

		const prettyList = orList.format(actualSubcommandNames);

		await callback({
			components: [
				createErrorContainer(
					`The subcommand you provided is unknown to me or you didn't provide any! ${pluralize(
						actualSubcommandNames.length,
						'This is',
						'These are',
					)} the ${pluralize(actualSubcommandNames.length, 'subcommand', 'subcommands')} I know about: ${prettyList}`,
				),
			],
		} as never);
	}
}

async function makeAndSendErrorMessage<Options>(
	error: Error | UserError,
	callback: (options: Options) => Awaitable<unknown>,
	piece: Piece,
) {
	const errorUuid = randomUUID();
	const webhook = useErrorWebhook();
	const { name, location } = piece;

	if (error instanceof UserError) {
		await callback({ components: [createErrorContainer(error.message)], allowedMentions: { parse: [] } } as never);

		return;
	}

	container.logger.error(
		`Encountered error while running command`,
		{ commandName: name, filePath: location.full },
		error,
	);

	await webhook.send({
		components: [
			createErrorContainer(
				`Encountered an unexpected error, take a look @here!\nUUID: ${bold(inlineCode(errorUuid))}`,
			)
				.addSeparatorComponents(createSeparator())
				.addTextDisplayComponents(
					createText(createSubheading('Command'), name),
					createText(createSubheading('Path'), location.full),
					createText(codeBlock('ansi', truncate(error.stack ?? error.message, 2_000))),
				),
		],
		flags: ComponentsV2Flags,
		allowedMentions: { parse: ['everyone'] },
		avatarURL: container.client.user!.displayAvatarURL(),
		username: 'Error encountered',
	});

	const errorContainer = createErrorContainer(createHeading('An unexpected error occurred! 😱'))
		.addSectionComponents(
			createSection(
				SupportServerButton,
				`Please send the following code to our [support server](${supportServerInvite}): ${bold(
					inlineCode(errorUuid),
				)}`,
			),
		)
		.addTextDisplayComponents(
			createText(`You can also mention the following error message: ${codeBlock('ansi', error.message)}`),
		);

	await callback({
		components: [errorContainer],
		allowedMentions: { parse: [] },
	} as never);
}
