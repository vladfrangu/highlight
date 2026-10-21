import {
	ButtonBuilder,
	ButtonStyle,
	Collection,
	ContainerBuilder,
	MessageFlags,
	OAuth2Routes,
	OAuth2Scopes,
	PermissionFlagsBits,
	PermissionsBitField,
	bold,
	chatInputApplicationCommandMention,
	hyperlink,
	inlineCode,
} from 'discord.js';
import type { Client, InteractionReplyOptions, MessageCreateOptions } from 'discord.js';
import { createInfoContainer, createSeparator, createText } from '#utils/components';

const generateInvite = vi.hoisted(() => vi.fn<Client['generateInvite']>());

vi.mock('@sapphire/framework', async (importActual) => {
	// eslint-disable-next-line @typescript-eslint/consistent-type-imports
	const actual = await importActual<typeof import('@sapphire/framework')>();

	generateInvite.mockImplementation(
		// eslint-disable-next-line unicorn/no-object-as-default-parameter
		(options = { scopes: [OAuth2Scopes.Bot, OAuth2Scopes.ApplicationsCommands] }) => {
			const query = new URLSearchParams({
				client_id: '1',
				scope: options.scopes.join(' '),
			});

			if (options.permissions) {
				const resolved = PermissionsBitField.resolve(options.permissions);
				if (resolved) {
					query.set('permissions', resolved.toString());
				}
			}

			if (options.guild) {
				query.set('guild_id', options.guild as string);
			}

			return `${OAuth2Routes.authorizationURL}?${query.toString()}`;
		},
	);

	// Only the `test` command is registered globally, `guild-test` is only registered in guild `1`
	const commands = new Map([
		[
			'test',
			{
				applicationCommandRegistry: {
					globalChatInputCommandIds: new Set(['100']),
					guildIdToChatInputCommandIds: new Collection(),
				},
			},
		],
		[
			'guild-test',
			{
				applicationCommandRegistry: {
					globalChatInputCommandIds: new Set(),
					guildIdToChatInputCommandIds: new Collection([['1', new Set(['200'])]]),
				},
			},
		],
	]);

	return {
		...actual,
		container: { client: { generateInvite }, stores: new Map([['commands', commands]]) },
	};
});

const { container } = await import('@sapphire/framework');
const {
	withDeprecationWarningForMessageCommands,
	createDeprecationNotice,
	createDeprecationSection,
	createReauthorizeButton,
} = await import('#hooks/withDeprecationWarningForMessageCommands');

const invite = container.client.generateInvite({
	scopes: [OAuth2Scopes.Bot, OAuth2Scopes.ApplicationsCommands],
	permissions: new PermissionsBitField([
		PermissionFlagsBits.ViewChannel,
		PermissionFlagsBits.ReadMessageHistory,
		PermissionFlagsBits.SendMessages,
		PermissionFlagsBits.EmbedLinks,
	]),
	guild: '1',
});

const authButton = new ButtonBuilder()
	.setStyle(ButtonStyle.Link)
	.setURL(invite)
	.setLabel('Re-authorize')
	.setEmoji('🤖');

const noticeLines = [
	'# -# Did you know?',
	`-# Message based commands are ${bold('deprecated')}, and will be removed in the future.`,
	`-# You should use the ${chatInputApplicationCommandMention('test', '100')} slash command instead!`,
];

const reauthorizeLine = `-# If you don't see the slash commands popping up when you type ${bold(
	inlineCode(`/test`),
)}, click the ${bold('Re-authorize')} button (or click ${bold(hyperlink('here', invite))}) and try again!`;

describe('message command deprecation hooks', () => {
	describe('createDeprecationNotice', () => {
		test('given no re-authorize url, it should just warn about the migration', () => {
			expect(createDeprecationNotice('test').toJSON().content).toEqual(noticeLines.join('\n'));
		});

		test('given a re-authorize url, it should also link to it', () => {
			expect(createDeprecationNotice('test', invite).toJSON().content).toEqual(
				[...noticeLines, reauthorizeLine].join('\n'),
			);
		});

		test('given a command only registered in the guild, it should mention the guild command', () => {
			expect(createDeprecationNotice('guild-test', null, '1').toJSON().content).toContain(
				chatInputApplicationCommandMention('guild-test', '200'),
			);
		});

		test('given an unregistered command, it should fall back to inline code', () => {
			expect(createDeprecationNotice('unknown').toJSON().content).toContain(bold(inlineCode('/unknown')));
		});
	});

	describe('createReauthorizeButton', () => {
		test('it should create a link button to the invite', () => {
			expect(createReauthorizeButton(invite).toJSON()).toEqual(authButton.toJSON());
		});
	});

	describe('createDeprecationSection', () => {
		test('it should put the notice next to the re-authorize button', () => {
			const section = createDeprecationSection('test', invite).toJSON();

			expect(section.components).toEqual([createDeprecationNotice('test', invite).toJSON()]);
			expect(section.accessory).toEqual(authButton.toJSON());
		});
	});

	describe('withDeprecationWarningForMessageCommands', () => {
		test('given options received from an interaction, then it should return the exact same data', () => {
			const original: InteractionReplyOptions = {
				components: [createInfoContainer('hi')],
				flags: MessageFlags.IsComponentsV2,
			};

			const result = withDeprecationWarningForMessageCommands({
				commandName: 'test',
				guildId: '1',
				options: original,
				receivedFromMessage: false,
			});

			expect(result).toBe(original);
		});

		describe('given options received from a message, then it should return the data with extra information about the deprecation', () => {
			test('given no components, it should add a container with the notice and button', () => {
				const options: MessageCreateOptions = {};

				const result = withDeprecationWarningForMessageCommands({
					commandName: 'test',
					guildId: '1',
					options,
					receivedFromMessage: true,
				});

				expect(result.flags).toEqual(MessageFlags.IsComponentsV2);
				expect(result.components).toHaveLength(1);
				expect(result.components![0]).toBeInstanceOf(ContainerBuilder);
				expect((result.components![0] as ContainerBuilder).toJSON()).toEqual(
					createInfoContainer().addSectionComponents(createDeprecationSection('test', invite)).toJSON(),
				);
			});

			test('given a container, it should append the notice and button to it without mutating the original', () => {
				const original = createInfoContainer('Hey there!');
				const originalJson = original.toJSON();

				const result = withDeprecationWarningForMessageCommands({
					commandName: 'test',
					guildId: '1',
					options: { components: [original], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral },
					receivedFromMessage: true,
				});

				expect(original.toJSON()).toEqual(originalJson);
				expect(result.components).toHaveLength(1);
				expect((result.components![0] as ContainerBuilder).toJSON()).toEqual(
					createInfoContainer('Hey there!')
						.addSeparatorComponents(createSeparator())
						.addSectionComponents(createDeprecationSection('test', invite))
						.toJSON(),
				);
			});

			test('given multiple containers, it should append to the last one', () => {
				const first = createInfoContainer('First');
				const second = createInfoContainer('Second');

				const result = withDeprecationWarningForMessageCommands({
					commandName: 'test',
					guildId: '1',
					options: { components: [first, second], flags: MessageFlags.IsComponentsV2 },
					receivedFromMessage: true,
				});

				expect(result.components).toHaveLength(2);
				expect(result.components![0]).toBe(first);
				expect((result.components![1] as ContainerBuilder).toJSON()).toEqual(
					createInfoContainer('Second')
						.addSeparatorComponents(createSeparator())
						.addSectionComponents(createDeprecationSection('test', invite))
						.toJSON(),
				);
			});

			test('given top level components without a container, it should add a container after them', () => {
				const text = createText('Hi');

				const result = withDeprecationWarningForMessageCommands({
					commandName: 'test',
					guildId: '1',
					options: { components: [text], flags: MessageFlags.IsComponentsV2 },
					receivedFromMessage: true,
				});

				expect(result.components).toHaveLength(2);
				expect(result.components![0]).toBe(text);
				expect(result.components![1]).toBeInstanceOf(ContainerBuilder);
			});

			test('it should strip the ephemeral flag and keep the other flags', () => {
				const result = withDeprecationWarningForMessageCommands({
					commandName: 'test',
					guildId: '1',
					options: {
						components: [createInfoContainer('hi')],
						flags:
							MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral | MessageFlags.SuppressNotifications,
					},
					receivedFromMessage: true,
				});

				expect(result.flags).toEqual(MessageFlags.IsComponentsV2 | MessageFlags.SuppressNotifications);
			});

			test('it should use the guild id when generating the invite', () => {
				const options: MessageCreateOptions = {};

				withDeprecationWarningForMessageCommands({
					commandName: 'test',
					guildId: '123',
					options,
					receivedFromMessage: true,
				});

				expect(generateInvite).toHaveBeenLastCalledWith(expect.objectContaining({ guild: '123' }));
			});
		});
	});
});
