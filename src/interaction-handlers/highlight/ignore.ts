import { ApplyOptions } from '@sapphire/decorators';
import { InteractionHandler, InteractionHandlerTypes } from '@sapphire/framework';
import {
	ButtonStyle,
	ComponentType,
	ContainerBuilder,
	channelMention,
	userMention,
	type ActionRowBuilder,
	type ButtonBuilder,
	type ButtonInteraction,
	type MessageActionRowComponentBuilder,
} from 'discord.js';
import { HighlightIgnoreCustomIdActions, HighlightIgnoreIdFactory } from '#customIds/highlight-ignore';
import { resolveCommandMention } from '#utils/commandMentions';
import { ComponentsV2Flags, EphemeralComponentsV2Flags, createSuccessContainer } from '#utils/components';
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

		let alreadyIgnored = false;
		let confirmation: string;
		let undoCommand: string;

		switch (parsedData.action) {
			case HighlightIgnoreCustomIdActions.Channel: {
				const member = await getDatabaseMember(guildId, userId);
				alreadyIgnored = member.ignoredChannels.includes(channelId);

				if (!alreadyIgnored) {
					await prisma.guildIgnoredChannel.create({ data: { guildId, userId, ignoredChannelId: channelId } });
				}

				confirmation = `Messages sent in ${channelMention(channelId)} will no longer highlight you.`;
				undoCommand = 'server-ignore-list';
				break;
			}

			case HighlightIgnoreCustomIdActions.User: {
				const member = await getDatabaseMember(guildId, userId);
				alreadyIgnored = member.ignoredUsers.includes(ignoredUserId);

				if (!alreadyIgnored) {
					await prisma.guildIgnoredUser.create({ data: { guildId, userId, ignoredUserId } });
				}

				confirmation = `Messages from ${userMention(ignoredUserId)} in that server will no longer highlight you.`;
				undoCommand = 'server-ignore-list';
				break;
			}

			case HighlightIgnoreCustomIdActions.UserGlobally: {
				const user = await getDatabaseUser(userId);
				alreadyIgnored = user.globallyIgnoredUsers.some((entry) => entry.ignoredUserId === ignoredUserId);

				if (!alreadyIgnored) {
					await prisma.globalIgnoredUser.create({ data: { userId, ignoredUserId } });
				}

				confirmation = `Messages from ${userMention(ignoredUserId)} in any server will no longer highlight you.`;
				undoCommand = 'globally-ignored-users';
				break;
			}
		}

		await interaction.update({
			components: interaction.message.components.map((component) => {
				const builder = new ContainerBuilder(component.toJSON() as never);

				// Nested builders come from discord.js' CJS copy of @discordjs/builders, so instanceof checks against
				// the ESM classes we import never match. Check the component type instead.
				const rows = builder.components.filter(
					(child): child is ActionRowBuilder<MessageActionRowComponentBuilder> =>
						child.data.type === ComponentType.ActionRow,
				);

				for (const row of rows) {
					for (const component of row.components) {
						if (
							component.data.type === ComponentType.Button &&
							'custom_id' in component.data &&
							component.data.custom_id === interaction.customId
						) {
							(component as ButtonBuilder)
								.setDisabled(true)
								.setLabel('Ignored')
								.setStyle(ButtonStyle.Success);
						}
					}
				}

				return builder;
			}),
			flags: ComponentsV2Flags,
		});

		await interaction.followUp({
			components: [
				createSuccessContainer(
					alreadyIgnored ? `✅ Already ignored! ${confirmation}` : `✅ Done! ${confirmation}`,
					`-# Changed your mind? Run ${resolveCommandMention(undoCommand, guildId, 'remove')} in that server to undo this.`,
				),
			],
			flags: EphemeralComponentsV2Flags,
			allowedMentions: { parse: [] },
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
