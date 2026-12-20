import { ApplyOptions } from '@sapphire/decorators';
import { Events, Listener } from '@sapphire/framework';
import { type Guild } from 'discord.js';
import { ensureGuild } from '#generated/prisma/sql';
import { useGuildJoinLeaveWebhook } from '#hooks/useGuildJoinLeaveWebhook';
import { ComponentsV2Flags } from '#utils/components';
import { createGuildNotification } from '#utils/guildNotifications';
import { pluralize } from '#utils/misc';
import { getUserTag } from '#utils/userTags';

@ApplyOptions<Listener.Options>({
	name: 'GuildCreateLogger',
	event: Events.GuildCreate,
})
export class GuildCreateListener extends Listener<typeof Events.GuildCreate> {
	public override async run(guild: Guild) {
		const { logger, colors, client, prisma } = this.container;

		// Always make sure the guild is in the database
		await prisma.$queryRawTyped(ensureGuild(guild.id));

		const webhook = useGuildJoinLeaveWebhook();

		const memberLabel = pluralize(guild.memberCount, 'member', 'members');

		const owner = await client.users.fetch(guild.ownerId);

		logger.info(
			`${colors.magenta('Application added to guild: ')}${colors.cyanBright(guild.name)} (${colors.green(
				guild.id,
			)}) with ${colors.green(guild.memberCount.toLocaleString())} ${memberLabel}, owned by ${colors.green(
				getUserTag(owner),
			)}`,
		);

		await webhook.send({
			components: [createGuildNotification('Application added to guild', guild, owner)],
			flags: ComponentsV2Flags,
			avatarURL: client.user!.displayAvatarURL(),
			username: 'Guild joined',
		});
	}
}
