import { none, some } from '@sapphire/framework';
import { createCustomIdFactory } from '#utils/customIds';
import type { PatternKind } from '#utils/patterns';

export const enum PatternsClearCustomIdActions {
	Confirm,
	Reject,
}

export interface PatternsClearCustomIdData {
	action: PatternsClearCustomIdActions;
	kind: PatternKind;
	userId: string;
}

export const PatternsClearIdFactory = createCustomIdFactory<PatternsClearCustomIdData>({
	prefix: 'p.clear:',
	decoder(id) {
		const split = id.split(':');

		if (split.length !== 3) {
			return none;
		}

		const [kind, action, userId] = split;

		return some({
			kind: Number.parseInt(kind, 10) as PatternKind,
			action: Number.parseInt(action, 10) as PatternsClearCustomIdActions,
			userId,
		});
	},
	encoder(prefix, data) {
		return some(`${prefix}${data.kind}:${data.action}:${data.userId}`);
	},
});
