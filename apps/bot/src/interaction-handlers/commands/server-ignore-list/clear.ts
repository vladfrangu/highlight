import { ApplyOptions } from '@sapphire/decorators';
import { InteractionHandler, InteractionHandlerTypes } from '@sapphire/framework';
import type { ButtonInteraction } from 'discord.js';
import { ServerIgnoreListClearCustomIdActions, ServerIgnoreListClearIdFactory } from '#customIds/server-ignore-list';
import { ComponentsV2Flags, EphemeralComponentsV2Flags, createInfoContainer } from '#utils/components';

@ApplyOptions<InteractionHandler.Options>({
	name: 'serverIgnoreListClear',
	interactionHandlerType: InteractionHandlerTypes.Button,
})
export class ServerIgnoreListClearHandler extends InteractionHandler {
	public override async run(interaction: ButtonInteraction, parsedData: InteractionHandler.ParseResult<this>) {
		if (!interaction.inGuild()) {
			await interaction.reply({
				components: [createInfoContainer('These buttons can only be used in a server')],
				flags: EphemeralComponentsV2Flags,
			});

			return;
		}

		if (interaction.user.id !== parsedData.userId) {
			await interaction.reply({
				components: [createInfoContainer("You cannot alter another user's ignore list")],
				flags: EphemeralComponentsV2Flags,
			});

			return;
		}

		switch (parsedData.action) {
			case ServerIgnoreListClearCustomIdActions.Confirm: {
				await this.container.prisma.guildIgnoredUser.deleteMany({
					where: { userId: parsedData.userId, guildId: interaction.guildId },
				});

				await this.container.prisma.guildIgnoredChannel.deleteMany({
					where: { userId: parsedData.userId, guildId: interaction.guildId },
				});

				await interaction.update({
					components: [createInfoContainer('Your ignore list has been cleared 🧹')],
					flags: ComponentsV2Flags,
				});

				break;
			}

			case ServerIgnoreListClearCustomIdActions.Reject: {
				await interaction.update({
					components: [createInfoContainer('Your ignore list has not been cleared')],
					flags: ComponentsV2Flags,
				});

				break;
			}
		}
	}

	public override parse(interaction: ButtonInteraction) {
		return ServerIgnoreListClearIdFactory.decodeId(interaction.customId);
	}
}
