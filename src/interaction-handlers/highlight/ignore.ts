import { ApplyOptions } from '@sapphire/decorators';
import { InteractionHandler, InteractionHandlerTypes } from '@sapphire/framework';
import { ActionRowBuilder, ButtonBuilder, ButtonStyle, ContainerBuilder, type ButtonInteraction } from 'discord.js';
import { HighlightIgnoreCustomIdActions, HighlightIgnoreIdFactory } from '#customIds/highlight-ignore';
import { ComponentsV2Flags } from '#utils/components';
import { getDatabaseMember, getDatabaseUser } from '#utils/db';

@ApplyOptions<InteractionHandler.Options>({
	name: 'highlightIgnore',
	interactionHandlerType: InteractionHandlerTypes.Button,
})
export class HighlightIgnoreHandler extends InteractionHandler {
	public override async run(interaction: ButtonInteraction, parsedData: InteractionHandler.ParseResult<this>) {
		const { prisma } = this.container;
		const { guildId, channelId, userId: ignoredUserId } = parsedData;
		const userId = interaction.user.id;

		switch (parsedData.action) {
			case HighlightIgnoreCustomIdActions.Channel: {
				const member = await getDatabaseMember(guildId, userId);

				if (!member.ignoredChannels.includes(channelId)) {
					await prisma.guildIgnoredChannel.create({ data: { guildId, userId, ignoredChannelId: channelId } });
				}

				break;
			}

			case HighlightIgnoreCustomIdActions.User: {
				const member = await getDatabaseMember(guildId, userId);

				if (!member.ignoredUsers.includes(ignoredUserId)) {
					await prisma.guildIgnoredUser.create({ data: { guildId, userId, ignoredUserId } });
				}

				break;
			}

			case HighlightIgnoreCustomIdActions.UserGlobally: {
				const user = await getDatabaseUser(userId);

				if (!user.globallyIgnoredUsers.some((entry) => entry.ignoredUserId === ignoredUserId)) {
					await prisma.globalIgnoredUser.create({ data: { userId, ignoredUserId } });
				}

				break;
			}
		}

		await interaction.update({
			components: interaction.message.components.map((component) => {
				const builder = new ContainerBuilder(component.toJSON() as never);

				for (const child of builder.components) {
					if (!(child instanceof ActionRowBuilder)) {
						continue;
					}

					for (const button of child.components) {
						if (
							button instanceof ButtonBuilder &&
							'custom_id' in button.data &&
							button.data.custom_id === interaction.customId
						) {
							button.setDisabled(true).setLabel('Ignored').setStyle(ButtonStyle.Success);
						}
					}
				}

				return builder;
			}),
			flags: ComponentsV2Flags,
		});
	}

	public override parse(interaction: ButtonInteraction) {
		// These buttons only live in highlight DMs
		if (interaction.inGuild()) {
			return this.none();
		}

		return HighlightIgnoreIdFactory.decodeId(interaction.customId);
	}
}
