import { ApplyOptions } from '@sapphire/decorators';
import { InteractionHandler, InteractionHandlerTypes } from '@sapphire/framework';
import type { ButtonInteraction } from 'discord.js';
import { HighlightCommandCustomIdActions, HighlightCommandIdFactory } from '#customIds/highlight';
import {
	ComponentsV2Flags,
	createErrorContainer,
	createInfoContainer,
	createSuccessContainer,
	resolveReplyFlags,
} from '#utils/components';
import { deleteUserData } from '#utils/db';
import { createUserDataArchive } from '#utils/userData';

@ApplyOptions<InteractionHandler.Options>({
	name: 'highlightCommandButtons',
	interactionHandlerType: InteractionHandlerTypes.Button,
})
export class HighlightCommandButtonsHandler extends InteractionHandler {
	public override async run(interaction: ButtonInteraction, parsedData: InteractionHandler.ParseResult<this>) {
		if (interaction.user.id !== parsedData.userId) {
			await interaction.reply({
				components: [createInfoContainer('This button is not for you')],
				flags: resolveReplyFlags(interaction),
			});

			return;
		}

		switch (parsedData.action) {
			case HighlightCommandCustomIdActions.DataDeleteConfirm: {
				// Build the archive first, afterwards there is nothing left to put in it
				const { attachment, file } = await createUserDataArchive(parsedData.userId);
				const { keptOptOutRecord } = await deleteUserData(parsedData.userId);

				await interaction.update({
					components: [
						createSuccessContainer(
							'Your data has been deleted 🧹',
							'The attached file is a copy of what was stored about you until now. Highlight no longer has it, so keep the file if you want it.',
							...(keptOptOutRecord
								? [
										'-# You are opted out, so I kept your user ID, the opt-out and when it happened. Opt back in and delete again to remove that too.',
									]
								: []),
						).addFileComponents(file),
					],
					files: [attachment],
					flags: ComponentsV2Flags,
				});

				break;
			}

			case HighlightCommandCustomIdActions.DataDeleteCancel: {
				await interaction.update({
					components: [createInfoContainer('Your data has not been deleted')],
					flags: ComponentsV2Flags,
				});

				break;
			}

			case HighlightCommandCustomIdActions.ResetDirectMessageCooldown: {
				// Sending a message can take longer than the 3 seconds we have to answer
				await interaction.deferUpdate();

				// Resetting is pointless, and abusable, while I still cannot reach the user
				try {
					await interaction.user.send({
						components: [
							createSuccessContainer(
								'This is a test message to check that I can reach you. It worked, so your cooldown was reset ✅',
							),
						],
						flags: ComponentsV2Flags,
					});
				} catch (error) {
					this.container.logger.debug('Test message for a cooldown reset could not be delivered', {
						userId: parsedData.userId,
						error,
					});

					// The original message keeps its button, so the user can fix their settings and try again
					await interaction.followUp({
						components: [
							createErrorContainer(
								'I tried to send you a direct message and it did not go through, so your cooldown was not reset.',
								'Make sure you allow direct messages from members of the servers we share and that you have not blocked me, then press the button again.',
							),
						],
						flags: resolveReplyFlags(interaction),
					});

					break;
				}

				await this.container.prisma.user.updateMany({
					where: { id: parsedData.userId },
					data: { directMessageFailedAttempts: 0, directMessageCooldownExpiresAt: null },
				});

				await interaction.editReply({
					components: [
						createSuccessContainer(
							'Your cooldown was reset, I will message you the next time something highlights you.',
							'-# I sent you a test message to make sure it works.',
						),
					],
					flags: ComponentsV2Flags,
				});

				break;
			}
		}
	}

	public override parse(interaction: ButtonInteraction) {
		return HighlightCommandIdFactory.decodeId(interaction.customId);
	}
}
