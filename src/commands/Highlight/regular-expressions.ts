import { ApplyOptions } from '@sapphire/decorators';
import { CommandOptionsRunTypeEnum } from '@sapphire/framework';
import type { Args } from '@sapphire/framework';
import type { Subcommand } from '@sapphire/plugin-subcommands';
import { InteractionContextType, bold, hyperlink, inlineCode, italic, quote } from 'discord.js';
import { PatternCommand, PatternNouns } from '#structures/PatternCommand';
import type { EncodedPatterns, PatternInput } from '#structures/PatternCommand';
import { Emojis, HelpDetailedDescriptionReplacers } from '#utils/misc';
import { PatternKind, containsReservedMarker, encodeRegularExpression, formatPattern } from '#utils/patterns';
import type { DecodedPattern } from '#utils/patterns';

const CaseSensitiveFlag = 'case-sensitive';

@ApplyOptions<Subcommand.Options>({
	description: 'Control which regular expressions highlight you in the current server',
	detailedDescription: [
		quote("Here's how you can add a regular expression that should highlight you:"),
		'',
		`For ${Emojis.ChatInputCommands} chat input commands: ${bold(
			inlineCode('/regular-expressions add pattern:<pattern>'),
		)}`,
		`For message based commands: ${bold(
			inlineCode(`${HelpDetailedDescriptionReplacers.UserMention} regular-expressions add <pattern>`),
		)}`,
		'',
		italic(
			`Regular expressions ignore casing by default. Set ${inlineCode(
				'case-sensitive',
			)} to true (or add ${inlineCode(`--${CaseSensitiveFlag}`)} in a message) to match the exact casing.`,
		),
		italic(
			`Patterns use the ${hyperlink(
				'RE2 syntax',
				'https://github.com/google/re2/wiki/Syntax',
			)}, which has no lookaheads or backreferences. A site like ${hyperlink(
				'regex101',
				'https://regex101.com/',
			)} helps with testing them. Pick its Golang flavor, which uses the same syntax.`,
		),
		'',
		quote('You can remove a regular expression with the `remove` subcommand.'),
		'',
		`For ${Emojis.ChatInputCommands} chat input commands: ${bold(
			inlineCode('/regular-expressions remove pattern:<pattern>'),
		)}`,
		`For message based commands: ${bold(
			inlineCode(`${HelpDetailedDescriptionReplacers.UserMention} regular-expressions remove <pattern>`),
		)}`,
		'',
		quote('You can see your regular expressions with `list`, and remove all of them with `clear`.'),
		'',
		`For ${Emojis.ChatInputCommands} chat input commands: ${bold(
			inlineCode('/regular-expressions list'),
		)} or ${bold(inlineCode('/regular-expressions clear'))}`,
		`For message based commands: ${bold(
			inlineCode(`${HelpDetailedDescriptionReplacers.UserMention} regular-expressions list`),
		)} or ${bold(inlineCode(`${HelpDetailedDescriptionReplacers.UserMention} regular-expressions clear`))}`,
		'',
		italic(`If you like your DMs, don't add ${inlineCode('.*')} or anything similar...`),
	].join('\n'),
	runIn: CommandOptionsRunTypeEnum.GuildAny,
	preconditions: ['UserNotOptedOut'],
	aliases: ['regex', 'regexes', 'rr', 'regular-expression', 'regular_expressions', 'regular_expression'],
	generateDashLessAliases: true,
	generateUnderscoreLessAliases: true,
	flags: [CaseSensitiveFlag],
	// Quotes are part of the pattern, not a way to group arguments
	quotes: [],
})
export class RegularExpressionsCommand extends PatternCommand {
	public subcommandMappings = this.createMappings({ withSet: false });

	protected readonly kind = PatternKind.RegularExpression;

	protected readonly noun = PatternNouns[PatternKind.RegularExpression];

	public override registerApplicationCommands(registry: Subcommand.Registry) {
		registry.registerChatInputCommand((regularExpressions) =>
			regularExpressions
				.setName(this.name)
				.setDescription(this.description)
				.setContexts(InteractionContextType.Guild)
				.addSubcommand((add) =>
					add
						.setName('add')
						.setDescription('Adds a regular expression that should highlight you in this server')
						.addStringOption((option) =>
							option.setName('pattern').setDescription('The regular expression to add').setRequired(true),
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
						.setDescription('Removes a regular expression that highlights you in this server')
						.addStringOption((option) =>
							option
								.setName('pattern')
								.setDescription('The regular expression to remove')
								.setRequired(true)
								.setAutocomplete(true),
						),
				)
				.addSubcommand((list) =>
					list
						.setName('list')
						.setDescription('Lists the regular expressions that highlight you in this server'),
				)
				.addSubcommand((clear) =>
					clear
						.setName('clear')
						.setDescription('Removes all the regular expressions that highlight you in this server'),
				)
				.addSubcommand((help) => help.setName('help').setDescription('Shows how to use this command')),
		);
	}

	protected resolveChatInputInput(interaction: Subcommand.ChatInputCommandInteraction<'cached'>): PatternInput {
		return {
			values: [interaction.options.getString('pattern', true)],
			caseSensitive: interaction.options.getBoolean(CaseSensitiveFlag) ?? false,
		};
	}

	protected async resolveMessageInput(args: Args): Promise<PatternInput> {
		// A regular expression can contain spaces, so everything after the subcommand is one pattern
		const pattern = (await args.restResult('string')).unwrapOr('');

		return { values: pattern.length ? [pattern] : [], caseSensitive: args.getFlags(CaseSensitiveFlag) };
	}

	protected async encode({ values, caseSensitive }: PatternInput): Promise<EncodedPatterns> {
		const accepted: string[] = [];
		const rejected: string[] = [];

		for (const source of values) {
			const stored = encodeRegularExpression(source, caseSensitive);
			const formatted = formatPattern({ value: source, caseSensitive });

			if (containsReservedMarker(source)) {
				rejected.push(`${formatted}\n└ This regular expression contains text reserved by Highlight`);
				continue;
			}

			const valid = await this.container.highlightManager.validateRegularExpression(stored).catch(() => null);

			if (valid === null) {
				rejected.push(
					`${formatted}\n└ I could not validate this regular expression right now, try again later`,
				);
				continue;
			}

			if (!valid) {
				rejected.push(
					`${formatted}\n└ This regular expression is not valid. Use a site like ${hyperlink(
						'regex101',
						'https://regex101.com/',
					)} with the Golang flavor to check it and try again`,
				);
				continue;
			}

			accepted.push(stored);
		}

		return { accepted, rejected };
	}

	protected matches(pattern: DecodedPattern, value: string) {
		return pattern.value === value;
	}
}
