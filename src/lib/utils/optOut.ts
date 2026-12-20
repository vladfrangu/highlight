import { container } from '@sapphire/framework';

/**
 * Returns which of the given users opted out, using a single query
 */
export async function fetchOptedOutUserIds(userIds: Iterable<string>) {
	const uniqueIds = [...new Set(userIds)];

	if (uniqueIds.length === 0) {
		return new Set<string>();
	}

	const users = await container.prisma.user.findMany({
		where: { id: { in: uniqueIds }, optedOut: true },
		select: { id: true },
	});

	return new Set(users.map((user) => user.id));
}

/**
 * Drops the messages whose authors opted out, keeping the order of the rest
 */
export async function excludeMessagesFromOptedOutAuthors<Entry extends { author: { id: string } }>(
	messages: Iterable<Entry>,
) {
	const entries = [...messages];
	const optedOutUserIds = await fetchOptedOutUserIds(entries.map((entry) => entry.author.id));

	return entries.filter((entry) => !optedOutUserIds.has(entry.author.id));
}
