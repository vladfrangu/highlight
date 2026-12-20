import { ApplyOptions } from '@sapphire/decorators';
import { Subcommand, type SubcommandMappingArray } from '@sapphire/plugin-subcommands';
import { InteractionContextType, bold, inlineCode, italic, quote } from 'discord.js';
import { resolveReplyFlags, createSuccessContainer } from '#utils/components';
import { Emojis } from '#utils/misc';

type Interaction = Subcommand.ChatInputCommandInteraction;

@ApplyOptions<Subcommand.Options>({
	description: 'Control whether messages from age-restricted channels can highlight you',
	detailedDescription: [
		quote('Messages from age-restricted channels do not highlight you unless you turn it on:'),
		'',
		`${Emojis.ChatInputCommands} ${bold(inlineCode('/adult-channel-highlights enable'))} and ${bold(
			inlineCode('/adult-channel-highlights disable'),
		)}`,
		'',
		italic(
			'Discord only lets adults run this command, in age-restricted channels or in my direct messages if you allowed age-restricted commands there. The setting applies to every server.',
		),
		italic('This command is only available as a slash command.'),
	].join('\n'),
})
export class AdultChannelHighlightsCommand extends Subcommand {
	public subcommandMappings: SubcommandMappingArray = [
		{ name: 'enable', chatInputRun: async (interaction: Interaction) => this.setEnabled(interaction, true) },
		{ name: 'disable', chatInputRun: async (interaction: Interaction) => this.setEnabled(interaction, false) },
	];

	public override registerApplicationCommands(registry: Subcommand.Registry) {
		registry.registerChatInputCommand((adultChannelHighlights) =>
			adultChannelHighlights
				.setName(this.name)
				.setDescription(this.description)
				// The setting belongs to the user, not to a server, so it is available everywhere
				.setContexts(InteractionContextType.Guild, InteractionContextType.BotDM)
				// Highlight cannot verify age itself, so Discord's own gate decides who can run this
				.setNSFW(true)
				.addSubcommand((enable) =>
					enable
						.setName('enable')
						.setDescription('Allows messages from age-restricted channels to highlight you (18+)'),
				)
				.addSubcommand((disable) =>
					disable
						.setName('disable')
						.setDescription('Stops messages from age-restricted channels from highlighting you'),
				),
		);
	}

	private async setEnabled(interaction: Interaction, enabled: boolean) {
		const userId = interaction.user.id;

		await this.container.prisma.user.upsert({
			where: { id: userId },
			create: { id: userId, adultChannelHighlights: enabled },
			update: { adultChannelHighlights: enabled },
		});

		await interaction.reply({
			components: [
				enabled
					? createSuccessContainer(
							'Messages from age-restricted channels can now highlight you, in every server.',
							'-# By turning this on you confirm that you are at least 18 years old and that receiving such content is legal where you live.',
						)
					: createSuccessContainer('Messages from age-restricted channels will no longer highlight you.'),
			],
			flags: resolveReplyFlags(interaction),
		});
	}
}
