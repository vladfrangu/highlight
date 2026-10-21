import { ApplyOptions } from '@sapphire/decorators';
import { Events, Listener } from '@sapphire/framework';
import { type Guild } from 'discord.js';
import { useGuildJoinLeaveWebhook } from '#hooks/useGuildJoinLeaveWebhook';
import { ComponentsV2Flags } from '#utils/components';
import { createGuildNotification } from '#utils/guildNotifications';
import { pluralize } from '#utils/misc';

@ApplyOptions<Listener.Options>({
	name: 'GuildDeleteLogger',
	event: Events.GuildDelete,
})
export class GuildDeleteListener extends Listener<typeof Events.GuildDelete> {
	public override async run(guild: Guild) {
		const { logger, colors, client } = this.container;

		const webhook = useGuildJoinLeaveWebhook();

		const memberLabel = pluralize(guild.memberCount, 'member', 'members');

		logger.info(
			`${colors.magenta('Application removed to guild: ')}${colors.cyanBright(guild.name)} (${colors.green(
				guild.id,
			)}) with ${colors.green(guild.memberCount.toLocaleString())} ${memberLabel}`,
		);

		await webhook.send({
			components: [createGuildNotification('Application removed from guild', guild)],
			flags: ComponentsV2Flags,
			avatarURL: client.user!.displayAvatarURL(),
			username: 'Guild left',
		});
	}
}
