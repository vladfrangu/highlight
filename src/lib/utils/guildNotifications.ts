import { container } from '@sapphire/framework';
import { ThumbnailBuilder, TimestampStyles, bold, inlineCode, time, type Guild, type User } from 'discord.js';
import { createHeading, createInfoContainer, createSection, createText } from '#utils/components';
import { pluralize } from '#utils/misc';
import { getUserTag } from '#utils/userTags';

export function createGuildNotification(title: string, guild: Guild, owner?: User) {
	const lines = [
		createHeading(title, container.client.user!.tag),
		`${bold(guild.name)} (${inlineCode(guild.id)})`,
		'',
		`- Members: ${bold(guild.memberCount.toLocaleString())} ${pluralize(guild.memberCount, 'member', 'members')}`,
		`- Created at: ${time(guild.createdTimestamp, TimestampStyles.LongDateShortTime)} (${guild.createdAt.toISOString()})`,
		...(owner ? [`- Owner: ${getUserTag(owner)}`] : []),
	];

	const iconURL = guild.iconURL();

	if (!iconURL) {
		return createInfoContainer().addTextDisplayComponents(createText(...lines));
	}

	return createInfoContainer().addSectionComponents(
		createSection(new ThumbnailBuilder().setURL(iconURL).setDescription(`${guild.name}'s icon`), ...lines),
	);
}
