import { ApplyOptions } from '@sapphire/decorators';
import { InteractionHandler, InteractionHandlerTypes } from '@sapphire/framework';
import type { ButtonInteraction } from 'discord.js';
import {
	GloballyIgnoredUsersClearCustomIdActions,
	GloballyIgnoredUsersClearIdFactory,
} from '#customIds/globally-ignored-users';
import { ComponentsV2Flags, EphemeralComponentsV2Flags, createInfoContainer } from '#utils/components';

@ApplyOptions<InteractionHandler.Options>({
	name: 'globallyIgnoredUsersClear',
	interactionHandlerType: InteractionHandlerTypes.Button,
})
export class GloballyIgnoredUsersClearHandler extends InteractionHandler {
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
			case GloballyIgnoredUsersClearCustomIdActions.Confirm: {
				await this.container.prisma.globalIgnoredUser.deleteMany({
					where: { userId: parsedData.userId },
				});

				await interaction.update({
					components: [createInfoContainer('Your global ignore list has been cleared 🧹')],
					flags: ComponentsV2Flags,
				});

				break;
			}

			case GloballyIgnoredUsersClearCustomIdActions.Reject: {
				await interaction.update({
					components: [createInfoContainer('Your global ignore list has not been cleared')],
					flags: ComponentsV2Flags,
				});

				break;
			}
		}
	}

	public override parse(interaction: ButtonInteraction) {
		return GloballyIgnoredUsersClearIdFactory.decodeId(interaction.customId);
	}
}
