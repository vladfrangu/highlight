import { ActionRowBuilder, PermissionFlagsBits, StringSelectMenuBuilder, bold, italic } from 'discord.js';
import { NotificationStyle } from '#generated/prisma/client';
import type { fetchMembersForHighlight } from '#generated/prisma/sql';
import { createHeading, createInfoContainer } from '#utils/components';

export const NotificationStyleSelectCustomId = 'ns.select';

/**
 * The permissions that make a member server staff, having any of them is enough
 */
export const GuildStaffPermissions = [
	PermissionFlagsBits.ManageGuild,
	PermissionFlagsBits.ManageChannels,
	PermissionFlagsBits.ManageRoles,
	PermissionFlagsBits.ModerateMembers,
];

export const NotificationStyles: Record<NotificationStyle, { description: string; label: string }> = {
	[NotificationStyle.WithContextAndAuthor]: {
		label: 'Message, author and context',
		description: 'The matching message, who sent it, and the messages before it',
	},
	[NotificationStyle.WithContextButNoAuthor]: {
		label: 'Message and context, no authors',
		description: 'The matching message and the messages before it, without who sent them',
	},
	[NotificationStyle.WithoutContextButWithAuthor]: {
		label: 'Message and author, no context',
		description: 'The matching message and who sent it, without the messages before it',
	},
	[NotificationStyle.WithoutContextOrAuthor]: {
		label: 'Message only',
		description: 'Only the matching message, without who sent it or the messages before it',
	},
	[NotificationStyle.LinkOnly]: {
		label: 'Link only',
		description: 'Only what matched, the channel and a link to the message',
	},
};

export interface NotificationContents {
	/** Who sent the matching message, and the messages before it when those are shown */
	author: boolean;
	/** The messages before the matching one */
	context: boolean;
	/** Nothing but the trigger, the channel and the link. Never set together with the other two */
	linkOnly: boolean;
}

const StyleContents: Record<NotificationStyle, NotificationContents> = {
	[NotificationStyle.WithContextAndAuthor]: { context: true, author: true, linkOnly: false },
	[NotificationStyle.WithContextButNoAuthor]: { context: true, author: false, linkOnly: false },
	[NotificationStyle.WithoutContextButWithAuthor]: { context: false, author: true, linkOnly: false },
	[NotificationStyle.WithoutContextOrAuthor]: { context: false, author: false, linkOnly: false },
	[NotificationStyle.LinkOnly]: { context: false, author: false, linkOnly: true },
};

/**
 * What a notification may contain: the stricter of the server's and the user's style on each switch,
 * so a user never receives more than the server allows. `null` means the user follows the server.
 */
export function resolveNotificationContents(
	serverStyle: NotificationStyle,
	userStyle: NotificationStyle | null = null,
): NotificationContents {
	const server = StyleContents[serverStyle];
	const user = userStyle ? StyleContents[userStyle] : server;

	return {
		context: server.context && user.context,
		author: server.author && user.author,
		linkOnly: server.linkOnly || user.linkOnly,
	};
}

type DatabaseNotificationStyle = NonNullable<fetchMembersForHighlight.Result['notification_style']>;

// Raw queries return the names the enum has in the database
const DatabaseNotificationStyles: Record<DatabaseNotificationStyle, NotificationStyle> = {
	WITH_CONTEXT_AND_AUTHOR: NotificationStyle.WithContextAndAuthor,
	WITH_CONTEXT_BUT_NO_AUTHOR: NotificationStyle.WithContextButNoAuthor,
	WITHOUT_CONTEXT_BUT_WITH_AUTHOR: NotificationStyle.WithoutContextButWithAuthor,
	WITHOUT_CONTEXT_OR_AUTHOR: NotificationStyle.WithoutContextOrAuthor,
	LINK_ONLY: NotificationStyle.LinkOnly,
};

export function fromDatabaseNotificationStyle(value: DatabaseNotificationStyle | null) {
	return value ? DatabaseNotificationStyles[value] : null;
}

export const NotificationStyleEntries = Object.entries(NotificationStyles) as [
	NotificationStyle,
	{ description: string; label: string },
][];

export function isNotificationStyle(value: string): value is NotificationStyle {
	return value in NotificationStyles;
}

export function createNotificationStyleContainer(current: NotificationStyle, changed = false) {
	return createInfoContainer(
		createHeading('Notification style', 'How much of a message members of this server receive in a highlight'),
		[
			`${changed ? 'This server now uses' : 'This server uses'} ${bold(NotificationStyles[current].label)}.`,
			italic(NotificationStyles[current].description),
			'',
			'Every notification also links to the message. Members only receive context from channels where they can read the message history.',
			'Members can choose to receive less than this for themselves, never more.',
		].join('\n'),
	).addActionRowComponents(
		new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
			new StringSelectMenuBuilder()
				.setCustomId(NotificationStyleSelectCustomId)
				.setPlaceholder('Choose a notification style')
				.addOptions(
					NotificationStyleEntries.map(([value, { label, description }]) => ({
						value,
						label,
						description,
						default: value === current,
					})),
				),
		),
	);
}
