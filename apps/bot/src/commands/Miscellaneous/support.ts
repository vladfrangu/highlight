import { ApplyOptions } from '@sapphire/decorators';
import { Command } from '@sapphire/framework';
import { type Message, ActionRowBuilder, italic, type ButtonBuilder } from 'discord.js';
import { withDeprecationWarningForMessageCommands } from '#hooks/withDeprecationWarningForMessageCommands';
import {
	resolveReplyFlags,
	createColorlessContainer,
	createSection,
	createSeparator,
	createText,
} from '#utils/components';
import { PrivacyPolicyButton, SupportServerButton, TermsOfServiceButton } from '#utils/misc';

@ApplyOptions<Command.Options>({
	description: 'Get a link to the support server for this application',
})
export class SupportCommand extends Command {
	public override async messageRun(message: Message) {
		return this._sharedRun(message, true);
	}

	public override async chatInputRun(interaction: Command.ChatInputCommandInteraction) {
		return this._sharedRun(interaction, false);
	}

	public override registerApplicationCommands(registry: Command.Registry) {
		registry.registerChatInputCommand((support) => support.setName(this.name).setDescription(this.description));
	}

	protected async _sharedRun(
		messageOrInteraction: Command.ChatInputCommandInteraction | Message,
		isMessage: boolean,
	) {
		const container = createColorlessContainer()
			.addSectionComponents(
				createSection(
					SupportServerButton,
					italic("It's dangerous to go alone if you are lost..."),
					"We're here to help you if you need help using Highlight! Just click the button to join the support server!",
				),
			)
			.addSeparatorComponents(createSeparator())
			.addTextDisplayComponents(createText('-# Looking for the legal documents? Here they are:'))
			.addActionRowComponents(
				new ActionRowBuilder<ButtonBuilder>().addComponents(TermsOfServiceButton, PrivacyPolicyButton),
			);

		await messageOrInteraction.reply(
			withDeprecationWarningForMessageCommands({
				commandName: this.name,
				guildId: messageOrInteraction.guildId,
				receivedFromMessage: isMessage,
				options: { components: [container], flags: resolveReplyFlags(messageOrInteraction) },
			}),
		);
	}
}
