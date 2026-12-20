import { AutoCompleteLimits } from '@sapphire/discord-utilities';
import type { Args } from '@sapphire/framework';
import { Subcommand, type SubcommandMappingArray } from '@sapphire/plugin-subcommands';
import { ActionRowBuilder, ButtonBuilder, ButtonStyle, bold, inlineCode } from 'discord.js';
import type { ContainerBuilder, Message } from 'discord.js';
import { PatternsClearCustomIdActions, PatternsClearIdFactory } from '#customIds/patterns';
import { withDeprecationWarningForMessageCommands } from '#hooks/withDeprecationWarningForMessageCommands';
import {
	EphemeralComponentsV2Flags,
	NoMentions,
	createBoundedList,
	createInfoContainer,
	createSeparator,
	createSubheading,
	createText,
	truncate,
} from '#utils/components';
import { getDatabaseMember, setMemberPatterns } from '#utils/db';
import { pluralize, resolveUserIdFromMessageOrInteraction } from '#utils/misc';
import { PatternKind, decodePatterns, formatPattern, hashPattern } from '#utils/patterns';
import type { DecodedPattern } from '#utils/patterns';
import type { HelpCommand } from '../../commands/Miscellaneous/help.js';

export type PatternCommandContext = Message<true> | Subcommand.ChatInputCommandInteraction<'cached'>;

export interface PatternInput {
	caseSensitive: boolean;
	values: string[];
}

export interface EncodedPatterns {
	/**
	 * The strings to store in the database
	 */
	accepted: string[];
	/**
	 * Lines describing what was refused and why
	 */
	rejected: string[];
}

/**
 * Shared behaviour for the commands that manage a member's words and regular expressions.
 * Both live in the same database column, the subclass decides which kind it manages.
 */
export abstract class PatternCommand extends Subcommand {
	protected abstract readonly kind: PatternKind;

	protected abstract readonly noun: { plural: string; singular: string };

	/**
	 * Reads what the user provided from a chat input interaction
	 */
	protected abstract resolveChatInputInput(
		interaction: Subcommand.ChatInputCommandInteraction<'cached'>,
	): PatternInput;

	/**
	 * Reads what the user provided from a message
	 */
	protected abstract resolveMessageInput(args: Args): Promise<PatternInput>;

	/**
	 * Validates the values and turns them into the strings stored in the database
	 */
	protected abstract encode(input: PatternInput): Promise<EncodedPatterns>;

	/**
	 * Whether a value typed by the user refers to the given stored pattern
	 */
	protected abstract matches(pattern: DecodedPattern, value: string): boolean;

	public override async autocompleteRun(interaction: Subcommand.AutocompleteInteraction) {
		if (!interaction.inGuild()) {
			await interaction.respond([]);
			return;
		}

		const member = await this.container.prisma.member.findUnique({
			where: { guildId_userId: { guildId: interaction.guildId, userId: interaction.user.id } },
		});

		const focused = interaction.options.getFocused().toLowerCase();

		const choices = decodePatterns(member?.regularExpressions ?? [], this.kind)
			.filter((pattern) => pattern.value.toLowerCase().includes(focused))
			.slice(0, AutoCompleteLimits.MaximumAmountOfOptions)
			.map((pattern) => ({
				name: truncate(pattern.value, AutoCompleteLimits.MaximumLengthOfNameOfOption),
				// Values are limited to 100 characters, longer patterns are referenced by their hash
				value:
					pattern.value.length > AutoCompleteLimits.MaximumLengthOfNameOfOption
						? hashPattern(pattern.stored)
						: pattern.value,
			}));

		await interaction.respond(choices);
	}

	protected createMappings({ withSet }: { withSet: boolean }): SubcommandMappingArray {
		const withInput = (
			run: (context: PatternCommandContext, input: PatternInput, receivedFromMessage: boolean) => Promise<void>,
		) =>
			({
				chatInputRun: async (interaction: Subcommand.ChatInputCommandInteraction<'cached'>) =>
					run(interaction, this.resolveChatInputInput(interaction), false),
				messageRun: async (message: Message<true>, args: Args) =>
					run(message, await this.resolveMessageInput(args), true),
			}) as const;

		const mappings: SubcommandMappingArray = [
			{ name: 'add', ...withInput(async (...args) => this.addSubcommand(...args)) },
			{ name: 'remove', ...withInput(async (...args) => this.removeSubcommand(...args)) },
			{
				name: 'list',
				chatInputRun: async (interaction: Subcommand.ChatInputCommandInteraction<'cached'>) =>
					this.listSubcommand(interaction, false),
				messageRun: async (message: Message<true>) => this.listSubcommand(message, true),
			},
			{
				name: 'clear',
				chatInputRun: async (interaction: Subcommand.ChatInputCommandInteraction<'cached'>) =>
					this.clearSubcommand(interaction, false),
				messageRun: async (message: Message<true>) => this.clearSubcommand(message, true),
			},
			{
				name: 'help',
				default: true,
				chatInputRun: async (interaction: Subcommand.ChatInputCommandInteraction<'cached'>) =>
					this.helpSubcommand(interaction, false),
				messageRun: async (message: Message<true>) => this.helpSubcommand(message, true),
			},
		];

		if (withSet) {
			mappings.push({ name: 'set', ...withInput(async (...args) => this.setSubcommand(...args)) });
		}

		return mappings;
	}

	protected async reply(context: PatternCommandContext, receivedFromMessage: boolean, container: ContainerBuilder) {
		await context.reply(
			withDeprecationWarningForMessageCommands({
				commandName: this.name,
				guildId: context.guildId,
				receivedFromMessage,
				options: { components: [container], flags: EphemeralComponentsV2Flags, allowedMentions: NoMentions },
			}),
		);
	}

	private async helpSubcommand(context: PatternCommandContext, receivedFromMessage: boolean) {
		const help = this.container.stores.get('commands').get('help') as HelpCommand;

		return help['sendSingleCommandHelp'](context, this, receivedFromMessage);
	}

	private async getPatterns(context: PatternCommandContext) {
		const userId = resolveUserIdFromMessageOrInteraction(context);
		const member = await getDatabaseMember(context.guildId, userId);

		return { userId, all: member.regularExpressions, mine: decodePatterns(member.regularExpressions, this.kind) };
	}

	private async listSubcommand(context: PatternCommandContext, receivedFromMessage: boolean) {
		const { mine } = await this.getPatterns(context);

		if (mine.length === 0) {
			await this.reply(
				context,
				receivedFromMessage,
				createInfoContainer(`You have no ${this.noun.plural} that highlight you in this server.`),
			);

			return;
		}

		const container = createInfoContainer(
			`You have ${bold(inlineCode(`${mine.length}`))} ${pluralize(
				mine.length,
				this.noun.singular,
				this.noun.plural,
			)} that highlight you in this server:`,
		)
			.addSeparatorComponents(createSeparator())
			.addTextDisplayComponents(createText(...createBoundedList(mine.map(formatPattern))));

		await this.reply(context, receivedFromMessage, container);
	}

	private async addSubcommand(context: PatternCommandContext, input: PatternInput, receivedFromMessage: boolean) {
		if (input.values.length === 0) {
			await this.replyWithMissingInput(context, receivedFromMessage, 'add');
			return;
		}

		const { userId, all } = await this.getPatterns(context);
		const { accepted, rejected } = await this.encode(input);

		const existing = new Set(all);
		const added = [...new Set(accepted)].filter((stored) => !existing.has(stored));
		const alreadyPresent = accepted.length - added.length;

		if (added.length) {
			await setMemberPatterns(context.guildId, userId, [...all, ...added]);
		}

		const container = createInfoContainer(
			added.length
				? `Here are the changes done to your ${this.noun.plural}:`
				: `No new ${this.noun.plural} were added.`,
		);

		this.addSection(container, 'Added', decodePatterns(added, this.kind).map(formatPattern));

		if (alreadyPresent > 0 && added.length === 0 && rejected.length === 0) {
			container.addTextDisplayComponents(createText(`-# Everything you provided was already in your list.`));
		}

		this.addSection(container, 'Not added', rejected);

		await this.reply(context, receivedFromMessage, container);
	}

	private async removeSubcommand(context: PatternCommandContext, input: PatternInput, receivedFromMessage: boolean) {
		if (input.values.length === 0) {
			await this.replyWithMissingInput(context, receivedFromMessage, 'remove');
			return;
		}

		const { userId, all, mine } = await this.getPatterns(context);

		const removed = mine.filter((pattern) =>
			input.values.some((value) => value === hashPattern(pattern.stored) || this.matches(pattern, value)),
		);
		const notPresent = input.values.filter(
			(value) => !mine.some((pattern) => value === hashPattern(pattern.stored) || this.matches(pattern, value)),
		);

		if (removed.length) {
			const toRemove = new Set(removed.map((pattern) => pattern.stored));

			await setMemberPatterns(
				context.guildId,
				userId,
				all.filter((stored) => !toRemove.has(stored)),
			);
		}

		const container = createInfoContainer(
			removed.length
				? `Here are the changes done to your ${this.noun.plural}:`
				: `No ${this.noun.plural} were removed.`,
		);

		this.addSection(container, 'Removed', removed.map(formatPattern));
		this.addSection(
			container,
			'Not present',
			notPresent.map((value) => formatPattern({ value, caseSensitive: false })),
		);

		await this.reply(context, receivedFromMessage, container);
	}

	private async setSubcommand(context: PatternCommandContext, input: PatternInput, receivedFromMessage: boolean) {
		if (input.values.length === 0) {
			await this.replyWithMissingInput(context, receivedFromMessage, 'set');
			return;
		}

		const { userId, all, mine } = await this.getPatterns(context);
		const { accepted, rejected } = await this.encode(input);
		const next = [...new Set(accepted)];

		// Refuse to wipe the list when nothing the user provided was usable
		if (next.length === 0) {
			const container = createInfoContainer(`Your ${this.noun.plural} were not changed.`);

			this.addSection(container, 'Not added', rejected);
			await this.reply(context, receivedFromMessage, container);

			return;
		}

		const previous = new Set(mine.map((pattern) => pattern.stored));

		await setMemberPatterns(context.guildId, userId, [...all.filter((stored) => !previous.has(stored)), ...next]);

		const container = createInfoContainer(
			`Your ${this.noun.plural} were replaced. You now have ${bold(inlineCode(`${next.length}`))} ${pluralize(
				next.length,
				this.noun.singular,
				this.noun.plural,
			)}:`,
		);

		this.addSection(container, 'Current list', decodePatterns(next, this.kind).map(formatPattern));
		this.addSection(container, 'Not added', rejected);

		await this.reply(context, receivedFromMessage, container);
	}

	private async clearSubcommand(context: PatternCommandContext, receivedFromMessage: boolean) {
		const userId = resolveUserIdFromMessageOrInteraction(context);

		const button = (action: PatternsClearCustomIdActions) =>
			new ButtonBuilder().setCustomId(
				PatternsClearIdFactory.encodeId({ action, kind: this.kind, userId }).unwrap(),
			);

		await this.reply(
			context,
			receivedFromMessage,
			createInfoContainer(
				`Are you sure you want to remove all of your ${this.noun.plural} in this server?`,
			).addActionRowComponents(
				new ActionRowBuilder<ButtonBuilder>().addComponents(
					button(PatternsClearCustomIdActions.Confirm)
						.setLabel('Confirm')
						.setStyle(ButtonStyle.Danger)
						.setEmoji('🧹'),
					button(PatternsClearCustomIdActions.Reject)
						.setLabel('Cancel')
						.setStyle(ButtonStyle.Secondary)
						.setEmoji('❌'),
				),
			),
		);
	}

	private async replyWithMissingInput(context: PatternCommandContext, receivedFromMessage: boolean, verb: string) {
		await this.reply(
			context,
			receivedFromMessage,
			createInfoContainer(`You need to provide at least one ${this.noun.singular} to ${verb}.`),
		);
	}

	private addSection(container: ContainerBuilder, title: string, lines: string[]) {
		if (lines.length === 0) {
			return;
		}

		container
			.addSeparatorComponents(createSeparator())
			.addTextDisplayComponents(createText(createSubheading(title), ...createBoundedList(lines, 1_200)));
	}
}

export const PatternNouns = {
	[PatternKind.Word]: { singular: 'word', plural: 'words' },
	[PatternKind.RegularExpression]: { singular: 'regular expression', plural: 'regular expressions' },
} as const;
