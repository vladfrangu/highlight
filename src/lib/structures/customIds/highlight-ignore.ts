import { none, some } from '@sapphire/framework';
import { createCustomIdFactory } from '#utils/customIds';

export const enum HighlightIgnoreCustomIdActions {
	Channel,
	User,
	UserGlobally,
}

export interface HighlightIgnoreCustomIdData {
	action: HighlightIgnoreCustomIdActions;
	channelId: string;
	guildId: string;
	userId: string;
}

export const HighlightIgnoreIdFactory = createCustomIdFactory<HighlightIgnoreCustomIdData>({
	prefix: 'highlight.ignore:',
	decoder(id) {
		const split = id.split(':');

		if (split.length !== 4) {
			return none;
		}

		const [action, guildId, channelId, userId] = split;

		return some({
			action: Number.parseInt(action, 10) as HighlightIgnoreCustomIdActions,
			guildId,
			channelId,
			userId,
		});
	},
	encoder(prefix, data) {
		return some(`${prefix}${data.action}:${data.guildId}:${data.channelId}:${data.userId}`);
	},
});
