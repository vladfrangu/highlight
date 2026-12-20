import { ApplyOptions } from '@sapphire/decorators';
import { CommandOptionsRunTypeEnum } from '@sapphire/framework';
import type { Args } from '@sapphire/framework';
import type { Subcommand } from '@sapphire/plugin-subcommands';
import { InteractionContextType, bold, inlineCode, italic, quote } from 'discord.js';
import { PatternCommand, PatternNouns } from '#structures/PatternCommand';
import type { EncodedPatterns, PatternInput } from '#structures/PatternCommand';
import { Emojis, HelpDetailedDescriptionReplacers, tryRegex } from '#utils/misc';
import { PatternKind, containsReservedMarker, encodeWord, formatPattern, tokenizeWords } from '#utils/patterns';
import type { DecodedPattern } from '#utils/patterns';

const CaseSensitiveFlag = 'case-sensitive';

@ApplyOptions<Subcommand.Options>({
	description: 'Control which words highlight you in the current server',
	detailedDescription: [
		quote("Here's how you can add words that should highlight you:"),
		'',
		`For ${Emojis.ChatInputCommands} chat input commands: ${bold(inlineCode('/words add words:<words>'))}`,
		`For message based commands: ${bold(
			inlineCode(`${HelpDetailedDescriptionReplacers.UserMention} words add <words>`),
		)}`,
		'',
		italic(
			`You can provide several words at once by separating them with spaces. Wrap a phrase in quotes to keep it together, like ${inlineCode(
				'"two words"',
			)}.`,
		),
		italic(
			`Words ignore casing by default. Set ${inlineCode('case-sensitive')} to true (or add ${inlineCode(
				`--${CaseSensitiveFlag}`,
			)} in a message) to only match the exact casing.`,
		),
		'',
		quote('You can remove words with the `remove` subcommand, or replace your whole list with `set`.'),
		'',
		`For ${Emojis.ChatInputCommands} chat input commands: ${bold(
			inlineCode('/words remove words:<words>'),
		)} or ${bold(inlineCode('/words set words:<words>'))}`,
		`For message based commands: ${bold(
			inlineCode(`${HelpDetailedDescriptionReplacers.UserMention} words remove <words>`),
		)} or ${bold(inlineCode(`${HelpDetailedDescriptionReplacers.UserMention} words set <words>`))}`,
		'',
		quote('You can see your words with the `list` subcommand, and remove all of them with `clear`.'),
		'',
		`For ${Emojis.ChatInputCommands} chat input commands: ${bold(inlineCode('/words list'))} or ${bold(
			inlineCode('/words clear'),
		)}`,
		`For message based commands: ${bold(
			inlineCode(`${HelpDetailedDescriptionReplacers.UserMention} words list`),
		)} or ${bold(inlineCode(`${HelpDetailedDescriptionReplacers.UserMention} words clear`))}`,
		'',
		italic(`Need wildcards or anything fancier? Use ${inlineCode('/regular-expressions')} instead.`),
	].join('\n'),
	runIn: CommandOptionsRunTypeEnum.GuildAny,
	preconditions: ['UserNotOptedOut'],
	aliases: ['word', 'w'],
	flags: [CaseSensitiveFlag],
})
export class WordsCommand extends PatternCommand {
	public subcommandMappings = this.createMappings({ withSet: true });

	protected readonly kind = PatternKind.Word;

	protected readonly noun = PatternNouns[PatternKind.Word];

	public override registerApplicationCommands(registry: Subcommand.Registry) {
		registry.registerChatInputCommand((words) =>
			words
				.setName(this.name)
				.setDescription(this.description)
				.setContexts(InteractionContextType.Guild)
				.addSubcommand((add) =>
					add
						.setName('add')
						.setDescription('Adds words that should highlight you in this server')
						.addStringOption((option) =>
							option
								.setName('words')
								.setDescription('The words to add, separated by spaces. Wrap phrases in "quotes"')
								.setRequired(true),
						)
						.addBooleanOption((option) =>
							option
								.setName(CaseSensitiveFlag)
								.setDescription('Whether the casing has to match exactly (default: false)'),
						),
				)
				.addSubcommand((remove) =>
					remove
						.setName('remove')
						.setDescription('Removes words that highlight you in this server')
						.addStringOption((option) =>
							option
								.setName('words')
								.setDescription('The words to remove, separated by spaces. Wrap phrases in "quotes"')
								.setRequired(true),
						),
				)
				.addSubcommand((set) =>
					set
						.setName('set')
						.setDescription('Replaces all the words that highlight you in this server')
						.addStringOption((option) =>
							option
								.setName('words')
								.setDescription('The new words, separated by spaces. Wrap phrases in "quotes"')
								.setRequired(true),
						)
						.addBooleanOption((option) =>
							option
								.setName(CaseSensitiveFlag)
								.setDescription('Whether the casing has to match exactly (default: false)'),
						),
				)
				.addSubcommand((list) =>
					list.setName('list').setDescription('Lists the words that highlight you in this server'),
				)
				.addSubcommand((clear) =>
					clear.setName('clear').setDescription('Removes all the words that highlight you in this server'),
				)
				.addSubcommand((help) => help.setName('help').setDescription('Shows how to use this command')),
		);
	}

	protected resolveChatInputInput(interaction: Subcommand.ChatInputCommandInteraction<'cached'>): PatternInput {
		return {
			values: tokenizeWords(interaction.options.getString('words', true)),
			caseSensitive: interaction.options.getBoolean(CaseSensitiveFlag) ?? false,
		};
	}

	protected async resolveMessageInput(args: Args): Promise<PatternInput> {
		// The argument parser already keeps quoted phrases together
		const values = (await args.repeatResult('string')).unwrapOr([]);

		return {
			values: values.map((value) => value.trim().replaceAll(/\s+/g, ' ')).filter((value) => value.length > 0),
			caseSensitive: args.getFlags(CaseSensitiveFlag),
		};
	}

	protected async encode({ values, caseSensitive }: PatternInput): Promise<EncodedPatterns> {
		const accepted: string[] = [];
		const rejected: string[] = [];

		for (const raw of values) {
			const word = caseSensitive ? raw : raw.toLowerCase();
			const stored = encodeWord(word, caseSensitive);

			if (containsReservedMarker(word) || !tryRegex(stored)[0]) {
				rejected.push(`${formatPattern({ value: word, caseSensitive })}\n└ This cannot be used as a word`);
				continue;
			}

			accepted.push(stored);
		}

		return { accepted, rejected };
	}

	protected matches(pattern: DecodedPattern, value: string) {
		return pattern.value.toLowerCase() === value.toLowerCase();
	}
}
