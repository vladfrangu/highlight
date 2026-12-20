import { ApplyOptions } from '@sapphire/decorators';
import { InteractionHandler, InteractionHandlerTypes } from '@sapphire/framework';
import type { StringSelectMenuInteraction } from 'discord.js';
import { ComponentsV2Flags, EphemeralComponentsV2Flags, createErrorContainer } from '#utils/components';
import {
	GuildStaffPermissions,
	NotificationStyleSelectCustomId,
	createNotificationStyleContainer,
	isNotificationStyle,
} from '#utils/notificationStyles';

@ApplyOptions<InteractionHandler.Options>({
	name: 'notificationStyleSelect',
	interactionHandlerType: InteractionHandlerTypes.SelectMenu,
})
export class NotificationStyleSelectHandler extends InteractionHandler {
	public override async run(interaction: StringSelectMenuInteraction) {
		const [notificationStyle] = interaction.values;

		if (!interaction.inGuild() || !isNotificationStyle(notificationStyle)) {
			await interaction.reply({
				components: [createErrorContainer('This can only be used in a server.')],
				flags: EphemeralComponentsV2Flags,
			});

			return;
		}

		// The command reply is ephemeral, but permissions can change while it is open
		if (!interaction.memberPermissions.any(GuildStaffPermissions, true)) {
			await interaction.reply({
				components: [createErrorContainer('You no longer have the permissions to change this.')],
				flags: EphemeralComponentsV2Flags,
			});

			return;
		}

		await this.container.prisma.guild.upsert({
			where: { guildId: interaction.guildId },
			create: { guildId: interaction.guildId, notificationStyle },
			update: { notificationStyle },
		});

		await interaction.update({
			components: [createNotificationStyleContainer(notificationStyle, true)],
			flags: ComponentsV2Flags,
		});
	}

	public override parse(interaction: StringSelectMenuInteraction) {
		return interaction.isStringSelectMenu() && interaction.customId === NotificationStyleSelectCustomId
			? this.some()
			: this.none();
	}
}
