import { Time } from '@sapphire/time-utilities';
import type { MaintenanceTask } from '../lib/scheduler.js';

const INTERVAL_MS = Time.Hour;

export const removeEmptyUsers: MaintenanceTask = {
	name: 'remove-empty-users',
	intervalMs: INTERVAL_MS,
	async run({ prisma }) {
		const { count } = await prisma.user.deleteMany({
			where: {
				// An opt-out records an objection under GDPR article 21, so those rows always stay
				optedOut: false,
				gracePeriod: null,
				adultChannelHighlights: false,
				notificationStyle: null,
				directMessageFailedAttempts: 0,
				directMessageCooldownExpiresAt: null,
				members: { none: {} },
				globallyIgnoredUsers: { none: {} },
				userActivity: { none: {} },
			},
		});

		return { deletedUsers: count };
	},
};
