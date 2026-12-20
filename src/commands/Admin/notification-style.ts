import { ApplyOptions } from '@sapphire/decorators';
import { Command } from '@sapphire/framework';
import { InteractionContextType, PermissionFlagsBits, bold, inlineCode, italic, quote } from 'discord.js';
import { EphemeralComponentsV2Flags } from '#utils/components';
import { Emojis } from '#utils/misc';
import { createNotificationStyleContainer } from '#utils/notificationStyles';

@ApplyOptions<Command.Options>({
	description: 'Control how much of a message a highlight notification contains in this server',
	detailedDescription: [
		quote('See the current notification style of this server, and pick another one from the dropdown:'),
		'',
		`For ${Emojis.ChatInputCommands} chat input commands: ${bold(inlineCode('/notification-style'))}`,
		'',
		italic('This command is only available as a slash command.'),
	].join('\n'),
	preconditions: ['GuildStaff'],
})
export class NotificationStyleCommand extends Command {
	public override async chatInputRun(interaction: Command.ChatInputCommandInteraction<'cached'>) {
		const guildSettings = await this.container.prisma.guild.upsert({
			where: { guildId: interaction.guildId },
			create: { guildId: interaction.guildId },
			update: {},
		});

		await interaction.reply({
			components: [createNotificationStyleContainer(guildSettings.notificationStyle)],
			flags: EphemeralComponentsV2Flags,
		});
	}

	public override registerApplicationCommands(registry: Command.Registry) {
		registry.registerChatInputCommand((notificationStyle) =>
			notificationStyle
				.setName(this.name)
				.setDescription(this.description)
				.setContexts(InteractionContextType.Guild)
				.setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),
		);
	}
}
