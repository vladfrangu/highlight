import { ActionRowBuilder, ButtonBuilder, ButtonStyle, bold, channelMention, inlineCode } from 'discord.js';
import { ServerIgnoreListPageIdFactory } from '#customIds/server-ignore-list';
import { createInfoContainer, createSeparator, createSubheading, createText } from '#utils/components';
import { getDatabaseMember } from '#utils/db';
import { formatIgnoredUser } from '#utils/globallyIgnoredUsers';
import { pluralize } from '#utils/misc';

/**
 * Every listed user needs their username fetched, so pages are kept small
 */
export const ServerIgnoreListPageSize = 15;

function formatIgnoredChannel(id: string) {
	return `- ${channelMention(id)} (${inlineCode(id)})`;
}

/**
 * Builds one page of a member's server ignore list, users first and channels after them,
 * or `null` if they are not ignoring anything. A page past the end shows the last page.
 */
export async function createServerIgnoreListPage(guildId: string, userId: string, requestedPage: number) {
	const member = await getDatabaseMember(guildId, userId);

	const userCount = member.ignoredUsers.length;
	const channelCount = member.ignoredChannels.length;

	if (userCount + channelCount === 0) {
		return null;
	}

	const entries = [
		...member.ignoredUsers.toSorted((a, b) => a.localeCompare(b)).map((id) => ({ type: 'user' as const, id })),
		...member.ignoredChannels
			.toSorted((a, b) => a.localeCompare(b))
			.map((id) => ({ type: 'channel' as const, id })),
	];

	const pageCount = Math.ceil(entries.length / ServerIgnoreListPageSize);
	const page = Math.min(Math.max(requestedPage, 0), pageCount - 1);
	const shown = entries.slice(page * ServerIgnoreListPageSize, (page + 1) * ServerIgnoreListPageSize);

	const users = await Promise.all(
		shown.filter((entry) => entry.type === 'user').map(async (entry) => formatIgnoredUser(entry.id)),
	);
	const channels = shown.filter((entry) => entry.type === 'channel').map((entry) => formatIgnoredChannel(entry.id));

	const result = createInfoContainer(
		`You are ignoring ${bold(inlineCode(`${userCount}`))} ${pluralize(userCount, 'user', 'users')} and ${bold(
			inlineCode(`${channelCount}`),
		)} ${pluralize(channelCount, 'channel', 'channels')} in this server:`,
	);

	if (users.length) {
		result
			.addSeparatorComponents(createSeparator())
			.addTextDisplayComponents(createText(createSubheading('Users'), ...users));
	}

	if (channels.length) {
		result
			.addSeparatorComponents(createSeparator())
			.addTextDisplayComponents(createText(createSubheading('Channels'), ...channels));
	}

	if (pageCount === 1) {
		return result;
	}

	const pageButton = (target: number, label: string, emoji: string) =>
		new ButtonBuilder()
			.setCustomId(ServerIgnoreListPageIdFactory.encodeId({ page: target, userId }).unwrap())
			.setLabel(label)
			.setEmoji(emoji)
			.setStyle(ButtonStyle.Secondary)
			.setDisabled(target < 0 || target >= pageCount);

	return result
		.addSeparatorComponents(createSeparator())
		.addTextDisplayComponents(createText(`-# Page ${page + 1} of ${pageCount}`))
		.addActionRowComponents(
			new ActionRowBuilder<ButtonBuilder>().addComponents(
				pageButton(page - 1, 'Previous', '◀️'),
				pageButton(page + 1, 'Next', '▶️'),
			),
		);
}
