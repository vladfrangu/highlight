import { container } from '@sapphire/framework';
import { ChannelType } from 'discord.js';
import { createFakeThread } from '#test/threads';
import { canMemberReadPrivateThread } from '#utils/privateThreadAccess';

const memberId = '10';
const member = { id: memberId } as any;
const logger = { warn: vi.fn() };

async function canRead(thread: ReturnType<typeof createFakeThread>) {
	return canMemberReadPrivateThread(thread as any, member);
}

beforeAll(() => {
	Object.assign(container, { logger });
});

beforeEach(() => {
	vi.clearAllMocks();
});

describe('private thread access', () => {
	it('should allow a thread member', async () => {
		expect(await canRead(createFakeThread({ memberIds: [memberId] }))).toBe(true);
	});

	it('should deny a non-member', async () => {
		expect(await canRead(createFakeThread({ memberIds: ['11'] }))).toBe(false);
		expect(logger.warn).not.toHaveBeenCalled();
	});

	it('should allow a non-member with Manage Threads without asking Discord', async () => {
		const thread = createFakeThread({ managerIds: [memberId] });

		expect(await canRead(thread)).toBe(true);
		expect(thread.members.fetch).not.toHaveBeenCalled();
	});

	it('should deny a member who was removed but is still cached', async () => {
		expect(await canRead(createFakeThread({ cachedMemberIds: [memberId] }))).toBe(false);
	});

	it('should ask Discord again for every check', async () => {
		const thread = createFakeThread({ memberIds: [memberId] });

		await canRead(thread);
		await canRead(thread);

		expect(thread.members.fetch).toHaveBeenCalledTimes(2);
		expect(thread.members.fetch).toHaveBeenCalledWith({ member: memberId, force: true, cache: false });
	});

	it('should deny and warn when the lookup fails for another reason', async () => {
		const error = new Error('boom');

		expect(await canRead(createFakeThread({ memberIds: [memberId], fetchError: error }))).toBe(false);
		expect(logger.warn).toHaveBeenCalledTimes(1);
		expect(logger.warn.mock.calls[0][2]).toBe(error);
	});

	it.each([ChannelType.PublicThread, ChannelType.AnnouncementThread, ChannelType.GuildText])(
		'should allow channel type %s without asking Discord',
		async (type) => {
			const thread = createFakeThread({ type });

			expect(await canRead(thread)).toBe(true);
			expect(thread.members.fetch).not.toHaveBeenCalled();
		},
	);
});
