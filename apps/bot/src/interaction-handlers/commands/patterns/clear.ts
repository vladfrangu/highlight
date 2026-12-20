import { ApplyOptions } from '@sapphire/decorators';
import { InteractionHandler, InteractionHandlerTypes } from '@sapphire/framework';
import type { ButtonInteraction } from 'discord.js';
import { PatternsClearCustomIdActions, PatternsClearIdFactory } from '#customIds/patterns';
import { PatternNouns } from '#structures/PatternCommand';
import { ComponentsV2Flags, EphemeralComponentsV2Flags, createInfoContainer } from '#utils/components';
import { getDatabaseMember, setMemberPatterns } from '#utils/db';
import { decodePattern } from '#utils/patterns';

@ApplyOptions<InteractionHandler.Options>({
	name: 'patternsClear',
	interactionHandlerType: InteractionHandlerTypes.Button,
})
export class PatternsClearHandler extends InteractionHandler {
	public override async run(interaction: ButtonInteraction, parsedData: InteractionHandler.ParseResult<this>) {
		const { plural } = PatternNouns[parsedData.kind];

		if (!interaction.inGuild()) {
			await interaction.reply({
				components: [createInfoContainer('These buttons can only be used in a server')],
				flags: EphemeralComponentsV2Flags,
			});

			return;
		}

		if (interaction.user.id !== parsedData.userId) {
			await interaction.reply({
				components: [createInfoContainer(`You cannot alter another user's ${plural}`)],
				flags: EphemeralComponentsV2Flags,
			});

			return;
		}

		if (parsedData.action === PatternsClearCustomIdActions.Reject) {
			await interaction.update({
				components: [createInfoContainer(`Your ${plural} have not been cleared`)],
				flags: ComponentsV2Flags,
			});

			return;
		}

		const member = await getDatabaseMember(interaction.guildId, parsedData.userId);

		await setMemberPatterns(
			interaction.guildId,
			parsedData.userId,
			member.regularExpressions.filter((stored) => decodePattern(stored).kind !== parsedData.kind),
		);

		await interaction.update({
			components: [createInfoContainer(`Your ${plural} have been cleared 🧹`)],
			flags: ComponentsV2Flags,
		});
	}

	public override parse(interaction: ButtonInteraction) {
		return PatternsClearIdFactory.decodeId(interaction.customId);
	}
}
