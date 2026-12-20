import { container } from '@sapphire/framework';
import {
	ActionRowBuilder,
	ButtonBuilder,
	ButtonStyle,
	bold,
	escapeMarkdown,
	inlineCode,
	userMention,
} from 'discord.js';
import { GloballyIgnoredUsersPageIdFactory } from '#customIds/globally-ignored-users';
import { createInfoContainer, createSeparator, createText } from '#utils/components';
import { pluralize } from '#utils/misc';

/**
 * Every listed user needs their username fetched, so pages are kept small
 */
export const GloballyIgnoredUsersPageSize = 15;

export async function formatIgnoredUser(id: string) {
	const user = await container.client.users.fetch(id).catch(() => null);

	return `- ${user ? escapeMarkdown(user.username) : 'Unknown user'} (${userMention(id)}, ${inlineCode(id)})`;
}

/**
 * Builds one page of a user's global ignore list, or `null` if they are not ignoring anyone.
 * A page past the end shows the last page, the list can shrink while the message is open.
 */
export async function createGloballyIgnoredUsersPage(userId: string, requestedPage: number) {
	const { prisma } = container;

	const count = await prisma.globalIgnoredUser.count({ where: { userId } });

	if (count === 0) {
		return null;
	}

	const pageCount = Math.ceil(count / GloballyIgnoredUsersPageSize);
	const page = Math.min(Math.max(requestedPage, 0), pageCount - 1);

	const entries = await prisma.globalIgnoredUser.findMany({
		where: { userId },
		orderBy: { ignoredUserId: 'asc' },
		skip: page * GloballyIgnoredUsersPageSize,
		take: GloballyIgnoredUsersPageSize,
	});

	const lines = await Promise.all(entries.map(async (entry) => formatIgnoredUser(entry.ignoredUserId)));

	const result = createInfoContainer(
		`You are globally ignoring ${bold(inlineCode(`${count}`))} ${pluralize(count, 'user', 'users')}:`,
	)
		.addSeparatorComponents(createSeparator())
		.addTextDisplayComponents(createText(...lines));

	if (pageCount === 1) {
		return result;
	}

	const pageButton = (target: number, label: string, emoji: string) =>
		new ButtonBuilder()
			.setCustomId(GloballyIgnoredUsersPageIdFactory.encodeId({ page: target, userId }).unwrap())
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
