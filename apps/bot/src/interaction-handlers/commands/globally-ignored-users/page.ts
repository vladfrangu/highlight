import { ApplyOptions } from '@sapphire/decorators';
import { InteractionHandler, InteractionHandlerTypes } from '@sapphire/framework';
import type { ButtonInteraction } from 'discord.js';
import { GloballyIgnoredUsersPageIdFactory } from '#customIds/globally-ignored-users';
import { ComponentsV2Flags, resolveReplyFlags, NoMentions, createInfoContainer } from '#utils/components';
import { createGloballyIgnoredUsersPage } from '#utils/globallyIgnoredUsers';

@ApplyOptions<InteractionHandler.Options>({
	name: 'globallyIgnoredUsersPage',
	interactionHandlerType: InteractionHandlerTypes.Button,
})
export class GloballyIgnoredUsersPageHandler extends InteractionHandler {
	public override async run(interaction: ButtonInteraction, parsedData: InteractionHandler.ParseResult<this>) {
		if (interaction.user.id !== parsedData.userId) {
			await interaction.reply({
				components: [createInfoContainer("You cannot browse another user's ignore list")],
				flags: resolveReplyFlags(interaction),
			});

			return;
		}

		// Usernames are fetched from Discord, which can take longer than the 3 seconds we have to answer
		await interaction.deferUpdate();

		const page = await createGloballyIgnoredUsersPage(parsedData.userId, parsedData.page);

		await interaction.editReply({
			components: [page ?? createInfoContainer('You are not ignoring any users globally.')],
			flags: ComponentsV2Flags,
			allowedMentions: NoMentions,
		});
	}

	public override parse(interaction: ButtonInteraction) {
		return GloballyIgnoredUsersPageIdFactory.decodeId(interaction.customId);
	}
}
