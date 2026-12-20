import { none, some } from '@sapphire/framework';
import { createCustomIdFactory } from '#utils/customIds';

export const GloballyIgnoredUsersClearIdFactory = createCustomIdFactory({
	prefix: 'giu.clear:',
	decoder(id) {
		const split = id.split(':');

		if (split.length !== 2) {
			return none;
		}

		const [action, userId] = split;

		return some({ action: Number.parseInt(action, 10) as GloballyIgnoredUsersClearCustomIdActions, userId });
	},
	encoder(prefix, data) {
		return some(`${prefix}${data.action}:${data.userId}`);
	},
});

export const enum GloballyIgnoredUsersClearCustomIdActions {
	Confirm,
	Reject,
}

export interface GloballyIgnoredUsersPageCustomIdData {
	page: number;
	userId: string;
}

export const GloballyIgnoredUsersPageIdFactory = createCustomIdFactory<GloballyIgnoredUsersPageCustomIdData>({
	prefix: 'giu.page:',
	decoder(id) {
		const split = id.split(':');

		if (split.length !== 2) {
			return none;
		}

		const [page, userId] = split;

		return some({ page: Number.parseInt(page, 10), userId });
	},
	encoder(prefix, data) {
		return some(`${prefix}${data.page}:${data.userId}`);
	},
});
