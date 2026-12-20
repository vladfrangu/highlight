import { ActionRowBuilder, PermissionFlagsBits, StringSelectMenuBuilder, bold, italic } from 'discord.js';
import { GuildNotificationStyle } from '#generated/prisma/client';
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

export const NotificationStyles: Record<GuildNotificationStyle, { description: string; label: string }> = {
	[GuildNotificationStyle.WithContextAndAuthor]: {
		label: 'Message, author and context',
		description: 'The matching message, who sent it, and the messages before it',
	},
	[GuildNotificationStyle.WithContextButNoAuthor]: {
		label: 'Message and context, no authors',
		description: 'The matching message and the messages before it, without who sent them',
	},
	[GuildNotificationStyle.WithoutContextButWithAuthor]: {
		label: 'Message and author, no context',
		description: 'The matching message and who sent it, without the messages before it',
	},
	[GuildNotificationStyle.WithoutContextOrAuthor]: {
		label: 'Message only',
		description: 'Only the matching message, without who sent it or the messages before it',
	},
};

export function isNotificationStyle(value: string): value is GuildNotificationStyle {
	return value in NotificationStyles;
}

export function createNotificationStyleContainer(current: GuildNotificationStyle, changed = false) {
	const entries = Object.entries(NotificationStyles) as [
		GuildNotificationStyle,
		{ description: string; label: string },
	][];

	return createInfoContainer(
		createHeading('Notification style', 'How much of a message members of this server receive in a highlight'),
		[
			`${changed ? 'This server now uses' : 'This server uses'} ${bold(NotificationStyles[current].label)}.`,
			italic(NotificationStyles[current].description),
			'',
			'Every notification also links to the message. Members only receive context from channels where they can read the message history.',
		].join('\n'),
	).addActionRowComponents(
		new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
			new StringSelectMenuBuilder()
				.setCustomId(NotificationStyleSelectCustomId)
				.setPlaceholder('Choose a notification style')
				.addOptions(
					entries.map(([value, { label, description }]) => ({
						value,
						label,
						description,
						default: value === current,
					})),
				),
		),
	);
}
