import { ChannelType, PermissionFlagsBits, PermissionsBitField, RESTJSONErrorCodes } from 'discord.js';

interface FakeThreadOptions {
	/**
	 * Members discord.js still has cached, whether or not they are still in the thread
	 */
	cachedMemberIds?: string[];
	fetchError?: Error;
	/**
	 * Members with Manage Threads in the parent channel
	 */
	managerIds?: string[];
	/**
	 * Members Discord reports as being in the thread
	 */
	memberIds?: string[];
	type?: ChannelType;
}

/**
 * Creates the parts of a thread the access check needs, with the same cache semantics as discord.js
 */
export function createFakeThread({
	type = ChannelType.PrivateThread,
	memberIds = [],
	cachedMemberIds = [],
	managerIds = [],
	fetchError,
}: FakeThreadOptions = {}) {
	const members = new Set(memberIds);
	const cache = new Set(cachedMemberIds);

	const fetch = vi.fn(async ({ member, force = false }: { force?: boolean; member: string }) => {
		if (!force && cache.has(member)) {
			return { id: member };
		}

		if (fetchError) {
			throw fetchError;
		}

		if (!members.has(member)) {
			throw Object.assign(new Error('Unknown Member'), { code: RESTJSONErrorCodes.UnknownMember });
		}

		return { id: member };
	});

	return {
		id: '300',
		guildId: '100',
		parentId: '200',
		parent: { nsfw: false },
		type,
		nsfw: false,
		isTextBased: () => true,
		isThread: () => true,
		permissionsFor: ({ id }: { id: string }) =>
			new PermissionsBitField(
				managerIds.includes(id)
					? [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ManageThreads]
					: [PermissionFlagsBits.ViewChannel],
			),
		toString: () => '<#300>',
		members: { fetch },
	};
}
