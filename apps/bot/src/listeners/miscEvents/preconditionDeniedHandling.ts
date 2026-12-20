/* eslint-disable n/callback-return,promise/prefer-await-to-callbacks */
import { ApplyOptions } from '@sapphire/decorators';
import { Events, Listener } from '@sapphire/framework';
import type {
	UserError,
	Awaitable,
	ChatInputCommandDeniedPayload,
	ContextMenuCommandDeniedPayload,
	MessageCommandDeniedPayload,
} from '@sapphire/framework';
import { SubcommandPluginEvents, type ChatInputSubcommandDeniedPayload } from '@sapphire/plugin-subcommands';
import type { BaseMessageOptions, InteractionReplyOptions, MessageCreateOptions } from 'discord.js';
import { ComponentsV2Flags, resolveReplyFlags, createErrorContainer } from '#utils/components';

@ApplyOptions<Listener.Options>({ name: 'MessageCommandDenied', event: Events.MessageCommandDenied })
export class MessageCommandDenied extends Listener<typeof Events.MessageCommandDenied> {
	public override async run(error: UserError, { message }: MessageCommandDeniedPayload) {
		await makeAndSendDeniedMessage<MessageCreateOptions>(error, async (options) =>
			message.reply({ ...options, flags: ComponentsV2Flags }),
		);
	}
}

@ApplyOptions<Listener.Options>({ name: 'ChatInputCommandDenied', event: Events.ChatInputCommandDenied })
export class ChatInputCommandDenied extends Listener<typeof Events.ChatInputCommandDenied> {
	public override async run(error: UserError, { interaction }: ChatInputCommandDeniedPayload) {
		await makeAndSendDeniedMessage<InteractionReplyOptions>(error, async (options) => {
			if (interaction.replied) {
				return interaction.followUp({ ...options, flags: resolveReplyFlags(interaction) });
			} else if (interaction.deferred) {
				return interaction.editReply({ ...options, flags: ComponentsV2Flags } as never);
			}

			return interaction.reply({ ...options, flags: resolveReplyFlags(interaction) });
		});
	}
}

@ApplyOptions<Listener.Options>({
	name: 'ChatInputSubcommandDenied',
	event: SubcommandPluginEvents.ChatInputSubcommandDenied,
})
export class ChatInputSubcommandDenied extends Listener<typeof SubcommandPluginEvents.ChatInputSubcommandDenied> {
	public override async run(error: UserError, { interaction }: ChatInputSubcommandDeniedPayload) {
		await makeAndSendDeniedMessage<InteractionReplyOptions>(error, async (options) =>
			interaction.reply({ ...options, flags: resolveReplyFlags(interaction) }),
		);
	}
}

@ApplyOptions<Listener.Options>({ name: 'ContextMenuCommandDenied', event: Events.ContextMenuCommandDenied })
export class ContextMenuCommandDenied extends Listener<typeof Events.ContextMenuCommandDenied> {
	public override async run(error: UserError, { interaction }: ContextMenuCommandDeniedPayload) {
		await makeAndSendDeniedMessage<InteractionReplyOptions>(error, async (options) => {
			if (interaction.replied) {
				return interaction.followUp({ ...options, flags: resolveReplyFlags(interaction) });
			} else if (interaction.deferred) {
				return interaction.editReply({ ...options, flags: ComponentsV2Flags } as never);
			}

			return interaction.reply({ ...options, flags: resolveReplyFlags(interaction) });
		});
	}
}

async function makeAndSendDeniedMessage<Options extends BaseMessageOptions>(
	error: UserError,
	callback: (options: Options) => Awaitable<unknown>,
) {
	const container = createErrorContainer(`🙈 You cannot run this command! ${error.message}`);

	await callback({ components: [container] } as never);
}
