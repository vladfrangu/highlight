import { container } from '@sapphire/framework';
import type { DiscordAPIError, GuildMember, GuildTextBasedChannel } from 'discord.js';
import { ChannelType, PermissionFlagsBits, RESTJSONErrorCodes } from 'discord.js';

/**
 * Returns whether the member can read a private thread, which takes more than seeing its parent channel:
 * they have to be in the thread, or have Manage Threads. Any other channel always passes.
 */
export async function canMemberReadPrivateThread(channel: GuildTextBasedChannel, member: GuildMember) {
	if (channel.type !== ChannelType.PrivateThread) {
		return true;
	}

	if (channel.permissionsFor(member, true)?.has(PermissionFlagsBits.ManageThreads)) {
		return true;
	}

	try {
		// Without the Guild Members intent removals never reach the cache, so Discord is always asked
		await channel.members.fetch({ member: member.id, force: true, cache: false });

		return true;
	} catch (error) {
		// Anything other than "not a member" is unexpected, and the member is still kept out
		if ((error as DiscordAPIError)?.code !== RESTJSONErrorCodes.UnknownMember) {
			container.logger.warn(
				`Failed to check if member is in private thread`,
				{ memberId: member.id, channelId: channel.id, guildId: channel.guildId },
				error,
			);
		}

		return false;
	}
}
