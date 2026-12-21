import { container } from '@sapphire/framework';
import { ChannelType, Collection, PermissionFlagsBits, RESTJSONErrorCodes } from 'discord.js';
import { NotificationStyle } from '#generated/prisma/client';
import { createFakeThread } from '#test/threads';
import { WorkerType } from '#types/WorkerTypes';
import { HighlightParser } from '../../src/listeners/highlightRelated/parseMessage.js';

const guildId = '100';
const channelId = '200';
const memberId = '10';
const trigger = 'super secret pattern';

const optedOutUserIds = new Set<string>();

const findMany = vi.fn(async ({ where }: { where: { id: { in: string[] } } }) =>
	where.id.in.filter((id) => optedOutUserIds.has(id)).map((id) => ({ id })),
);
const update = vi.fn(async () => null);
const upsert = vi.fn(async () => null);
const logger = { debug: vi.fn(), warn: vi.fn(), error: vi.fn() };
const parseHighlight = vi.fn(async () => [
	{ results: [], memberIds: [] },
	{ results: [], memberIds: [] },
]);

// The listener is only used for its methods, so it is created without going through the piece loader
const listener = Object.create(HighlightParser.prototype) as any;

function createUser(id: string) {
	return {
		id,
		bot: false,
		system: false,
		displayName: `User ${id}`,
		username: `user${id}`,
		discriminator: '0',
		displayAvatarURL: () => `https://cdn.example/${id}.png`,
	};
}

function createHistoryMessage(id: string, authorId: string) {
	return {
		id,
		author: createUser(authorId),
		content: `content from ${authorId}`,
		createdAt: new Date(0),
		url: `https://discord.com/channels/${guildId}/${channelId}/${id}`,
	};
}

function createMessage(
	authorId: string,
	{
		history = [],
		send = vi.fn(),
		channel,
		deniedPermissions = 0n,
	}: { channel?: any; deniedPermissions?: bigint; history?: any[]; send?: any } = {},
) {
	const permissions = { has: (permission: bigint) => (permission & deniedPermissions) === 0n };

	return {
		id: '999',
		guildId,
		channelId,
		content: 'hello there',
		webhookId: null,
		author: createUser(authorId),
		createdAt: new Date(0),
		createdTimestamp: 0,
		url: `https://discord.com/channels/${guildId}/${channelId}/999`,
		inGuild: () => true,
		mentions: { users: new Collection(), repliedUser: null },
		guild: {
			name: 'Test guild',
			members: {
				fetchMe: async () => ({ id: '1' }),
				fetch: async () => ({ id: memberId, send }),
			},
		},
		channel: channel ?? {
			nsfw: false,
			isTextBased: () => true,
			isThread: () => false,
			permissionsFor: () => permissions,
			toString: () => `<#${channelId}>`,
			messages: {
				// Discord returns the newest message first
				fetch: async () => new Collection(history.toReversed().map((entry) => [entry.id, entry])),
			},
		},
	};
}

async function fetchHistory(notificationStyle: NotificationStyle, authorIds: string[]) {
	const history = authorIds.map((authorId, index) => createHistoryMessage(String(index + 1), authorId));

	return (await listener.fetchHistory(createMessage('20', { history }), { notificationStyle })) as {
		snippet: string;
	}[];
}

async function failToSend(error: unknown) {
	const message = createMessage('20', { send: vi.fn().mockRejectedValue(error) });

	await listener.handleHighlight(
		message,
		{ notificationStyle: NotificationStyle.WithContextAndAuthor },
		[],
		{ memberId, trigger, parsedContent: `someone said ${trigger}` },
		new Map(),
		WorkerType.Word,
	);
}

async function highlightIn(thread: ReturnType<typeof createFakeThread>, notificationStyle: NotificationStyle) {
	const send = vi.fn();

	await listener.handleHighlight(
		createMessage('20', { send, channel: thread }),
		{ notificationStyle },
		[],
		{ memberId, trigger, parsedContent: `someone said ${trigger}` },
		new Map(),
		WorkerType.Word,
	);

	return send;
}

function expectNoTrigger(call: unknown[]) {
	const [, params] = call as [string, Record<string, unknown>];

	expect(params).toMatchObject({ memberId, guildId, channelId });
	expect(params).not.toHaveProperty('trigger');
	expect(JSON.stringify(call)).not.toContain(trigger);
}

beforeAll(() => {
	Object.assign(container, {
		prisma: { user: { findMany, update, upsert } },
		logger,
		highlightManager: { parseHighlight },
	});
});

beforeEach(() => {
	optedOutUserIds.clear();
	vi.clearAllMocks();
});

describe('notification context', () => {
	const stylesWithContext = [NotificationStyle.WithContextAndAuthor, NotificationStyle.WithContextButNoAuthor];
	const stylesWithoutContext = [
		NotificationStyle.WithoutContextButWithAuthor,
		NotificationStyle.WithoutContextOrAuthor,
		NotificationStyle.LinkOnly,
	];

	it('should cover every notification style', () => {
		expect(new Set([...stylesWithContext, ...stylesWithoutContext])).toEqual(
			new Set(Object.values(NotificationStyle)),
		);
	});

	describe.each(stylesWithContext)('with style %s', (style) => {
		it('should keep every message when no author opted out', async () => {
			const history = await fetchHistory(style, ['30', '31', '30', '32', '33']);

			expect(history.map((entry) => entry.snippet)).toEqual([
				'content from 30',
				'content from 31',
				'content from 30',
				'content from 32',
				'content from 33',
			]);
		});

		it('should drop only the messages from authors who opted out', async () => {
			optedOutUserIds.add('30').add('32');

			const history = await fetchHistory(style, ['30', '31', '30', '32', '33']);

			expect(history.map((entry) => entry.snippet)).toEqual(['content from 31', 'content from 33']);
		});

		it('should return no context when every author opted out', async () => {
			optedOutUserIds.add('30').add('31');

			expect(await fetchHistory(style, ['30', '31', '30'])).toEqual([]);
		});

		it('should use one query for all authors', async () => {
			await fetchHistory(style, ['30', '31', '30', '32', '33']);

			expect(findMany).toHaveBeenCalledTimes(1);
			expect(findMany).toHaveBeenCalledWith({
				where: { id: { in: ['30', '31', '32', '33'] }, optedOut: true },
				select: { id: true },
			});
		});
	});

	it.each(stylesWithoutContext)('should not fetch any context with style %s', async (style) => {
		expect(await fetchHistory(style, ['30', '31'])).toEqual([]);
		expect(findMany).not.toHaveBeenCalled();
	});
});

describe('notification contents', () => {
	const authorId = '424242';
	const authorTag = `@user${authorId}`;
	const contextAuthorTag = '@user31';
	const parsedContent = `someone said ${trigger}`;
	const jumpUrl = `https://discord.com/channels/${guildId}/${channelId}/999`;

	async function notify(
		serverStyle: NotificationStyle,
		userStyle: NotificationStyle | null,
		options: { deniedPermissions?: bigint } = {},
	) {
		const send = vi.fn();
		const message = createMessage(authorId, { send, ...options });
		const history = [listener.resolveHistoryEntry(createHistoryMessage('1', '31'))];

		await listener.handleHighlight(
			message,
			{ notificationStyle: serverStyle },
			history,
			{ memberId, trigger, parsedContent },
			new Map([
				[
					memberId,
					{ ...listener.getMemberWithUserFromDatabase(new Map(), memberId), notification_style: userStyle },
				],
			]),
			WorkerType.Word,
		);

		expect(send).toHaveBeenCalledTimes(1);

		return JSON.stringify(send.mock.calls[0][0]);
	}

	it('should send the message, its author and the context when both allow it', async () => {
		const sent = await notify(NotificationStyle.WithContextAndAuthor, null);

		expect(sent).toContain(parsedContent);
		expect(sent).toContain(authorTag);
		expect(sent).toContain('content from 31');
		expect(sent).toContain(contextAuthorTag);
	});

	it('should send the message and its author without context when the server turned context off', async () => {
		const sent = await notify(NotificationStyle.WithoutContextButWithAuthor, null);

		expect(sent).toContain(parsedContent);
		expect(sent).toContain(authorTag);
		expect(sent).not.toContain('content from 31');
	});

	it('should not send context the server does not allow, whatever the user picked', async () => {
		const sent = await notify(
			NotificationStyle.WithoutContextButWithAuthor,
			NotificationStyle.WithContextAndAuthor,
		);

		expect(sent).toContain(parsedContent);
		expect(sent).not.toContain('content from 31');
	});

	it('should not send authors the server does not allow, whatever the user picked', async () => {
		const sent = await notify(NotificationStyle.WithContextButNoAuthor, NotificationStyle.WithContextAndAuthor);

		expect(sent).toContain('content from 31');
		expect(sent).not.toContain(authorTag);
		expect(sent).not.toContain(contextAuthorTag);
		expect(sent).not.toContain(authorId);
	});

	it('should hide the authors of the message and the context when the user picked that', async () => {
		const sent = await notify(NotificationStyle.WithContextAndAuthor, NotificationStyle.WithContextButNoAuthor);

		expect(sent).toContain(parsedContent);
		expect(sent).toContain('content from 31');
		expect(sent).not.toContain(authorTag);
		expect(sent).not.toContain(contextAuthorTag);
		expect(sent).not.toContain(authorId);
	});

	it('should not send context to a member who cannot read the message history', async () => {
		const sent = await notify(NotificationStyle.WithContextAndAuthor, null, {
			deniedPermissions: PermissionFlagsBits.ReadMessageHistory,
		});

		expect(sent).toContain(parsedContent);
		expect(sent).not.toContain('content from 31');
	});

	it.each([
		['the user', NotificationStyle.WithContextAndAuthor, NotificationStyle.LinkOnly],
		['the server', NotificationStyle.LinkOnly, NotificationStyle.WithContextAndAuthor],
		['the server, for a user who follows it', NotificationStyle.LinkOnly, null],
	])('should only send the trigger, the channel and the link when %s picked link only', async (_, server, user) => {
		const sent = await notify(server, user);

		expect(sent).toContain(trigger);
		expect(sent).toContain(`<#${channelId}>`);
		expect(sent).toContain(jumpUrl);
		expect(sent).not.toContain(parsedContent);
		expect(sent).not.toContain('content from 31');
		expect(sent).not.toContain(authorTag);
		expect(sent).not.toContain(contextAuthorTag);
		expect(sent).not.toContain(authorId);
		expect(sent).not.toContain('Author');
	});
});

describe('triggering message', () => {
	it('should not be parsed when its author opted out', async () => {
		optedOutUserIds.add('20');

		await listener.run(createMessage('20'));

		expect(parseHighlight).not.toHaveBeenCalled();
	});

	it('should be parsed when its author did not opt out', async () => {
		await listener.run(createMessage('20'));

		expect(parseHighlight).toHaveBeenCalledTimes(1);
	});
});

describe('failed direct message logs', () => {
	it('should not log the trigger when the user cannot be messaged', async () => {
		await failToSend({ code: RESTJSONErrorCodes.CannotSendMessagesToThisUser });

		expect(logger.warn).toHaveBeenCalledTimes(1);
		expect(logger.error).not.toHaveBeenCalled();
		expectNoTrigger(logger.warn.mock.calls[0]);
	});

	it('should not log the trigger on an unknown error', async () => {
		const error = new Error('boom');

		await failToSend(error);

		expect(logger.error).toHaveBeenCalledTimes(1);
		expect(logger.warn).not.toHaveBeenCalled();
		expectNoTrigger(logger.error.mock.calls[0]);
		expect(logger.error.mock.calls[0][2]).toBe(error);
	});
});

describe('private thread notifications', () => {
	describe.each(Object.values(NotificationStyle))('with style %s', (style) => {
		it('should notify a thread member', async () => {
			const send = await highlightIn(createFakeThread({ memberIds: [memberId] }), style);

			expect(send).toHaveBeenCalledTimes(1);
		});

		it('should notify a non-member with Manage Threads', async () => {
			const send = await highlightIn(createFakeThread({ managerIds: [memberId] }), style);

			expect(send).toHaveBeenCalledTimes(1);
		});

		it('should not notify a non-member', async () => {
			const send = await highlightIn(createFakeThread(), style);

			expect(send).not.toHaveBeenCalled();
		});

		it('should not notify a member who was removed but is still cached', async () => {
			const send = await highlightIn(createFakeThread({ cachedMemberIds: [memberId] }), style);

			expect(send).not.toHaveBeenCalled();
		});
	});

	it('should keep notifying in public threads without a member lookup', async () => {
		const thread = createFakeThread({ type: ChannelType.PublicThread });
		const send = await highlightIn(thread, NotificationStyle.WithContextAndAuthor);

		expect(send).toHaveBeenCalledTimes(1);
		expect(thread.members.fetch).not.toHaveBeenCalled();
	});
});
