import { container } from '@sapphire/framework';
import { bold, chatInputApplicationCommandMention, inlineCode } from 'discord.js';

/**
 * Resolves a clickable mention for a chat input command, falling back to bold inline code
 * when the command has not been registered with Discord yet.
 */
export function resolveCommandMention(commandName: string, guildId: string | null = null, subcommand?: string) {
	const fullName = subcommand ? `${commandName} ${subcommand}` : commandName;
	const fallback = bold(inlineCode(`/${fullName}`));
	const registry = container.stores.get('commands').get(commandName)?.applicationCommandRegistry;

	if (!registry) {
		return fallback;
	}

	const [globalId] = registry.globalChatInputCommandIds;
	const [guildCommandId] = guildId ? (registry.guildIdToChatInputCommandIds.get(guildId) ?? []) : [];
	const id = globalId ?? guildCommandId;

	if (!id) {
		return fallback;
	}

	return subcommand
		? chatInputApplicationCommandMention(commandName, subcommand, id)
		: chatInputApplicationCommandMention(commandName, id);
}
