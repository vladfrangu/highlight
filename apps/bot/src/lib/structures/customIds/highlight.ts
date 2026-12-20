import { none, some } from '@sapphire/framework';
import { createCustomIdFactory } from '#utils/customIds';

export const enum HighlightCommandCustomIdActions {
	DataDeleteConfirm,
	DataDeleteCancel,
	ResetDirectMessageCooldown,
}

export interface HighlightCommandCustomIdData {
	action: HighlightCommandCustomIdActions;
	userId: string;
}

export const HighlightCommandIdFactory = createCustomIdFactory<HighlightCommandCustomIdData>({
	prefix: 'h.cmd:',
	decoder(id) {
		const split = id.split(':');

		if (split.length !== 2) {
			return none;
		}

		const [action, userId] = split;

		return some({ action: Number.parseInt(action, 10) as HighlightCommandCustomIdActions, userId });
	},
	encoder(prefix, data) {
		return some(`${prefix}${data.action}:${data.userId}`);
	},
});
