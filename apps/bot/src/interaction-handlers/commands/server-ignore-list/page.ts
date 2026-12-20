import { ApplyOptions } from '@sapphire/decorators';
import { InteractionHandler, InteractionHandlerTypes } from '@sapphire/framework';
import type { ButtonInteraction } from 'discord.js';
import { ServerIgnoreListPageIdFactory } from '#customIds/server-ignore-list';
import { ComponentsV2Flags, EphemeralComponentsV2Flags, NoMentions, createInfoContainer } from '#utils/components';
import { createServerIgnoreListPage } from '#utils/serverIgnoreList';

@ApplyOptions<InteractionHandler.Options>({
	name: 'serverIgnoreListPage',
	interactionHandlerType: InteractionHandlerTypes.Button,
})
export class ServerIgnoreListPageHandler extends InteractionHandler {
	public override async run(interaction: ButtonInteraction, parsedData: InteractionHandler.ParseResult<this>) {
		if (!interaction.inGuild()) {
			await interaction.reply({
				components: [createInfoContainer('These buttons can only be used in a server')],
				flags: ComponentsV2Flags,
			});

			return;
		}

		if (interaction.user.id !== parsedData.userId) {
			await interaction.reply({
				components: [createInfoContainer("You cannot browse another user's ignore list")],
				flags: EphemeralComponentsV2Flags,
			});

			return;
		}

		// Usernames are fetched from Discord, which can take longer than the 3 seconds we have to answer
		await interaction.deferUpdate();

		const page = await createServerIgnoreListPage(interaction.guildId, parsedData.userId, parsedData.page);

		await interaction.editReply({
			components: [page ?? createInfoContainer('You are not ignoring any users or channels from this server.')],
			flags: ComponentsV2Flags,
			allowedMentions: NoMentions,
		});
	}

	public override parse(interaction: ButtonInteraction) {
		return ServerIgnoreListPageIdFactory.decodeId(interaction.customId);
	}
}
