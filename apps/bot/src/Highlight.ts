import '#setup';
import process from 'node:process';
import { resolveLogLevel } from '@highlight/common/logger';
import { container } from '@sapphire/framework';
import { Time } from '@sapphire/time-utilities';
import type { GuildMember, User } from 'discord.js';
import { ActivityType, GatewayIntentBits, IntentsBitField, Options } from 'discord.js';
import { HighlightClient } from '#structures/HighlightClient';

function clientUserFilter(member: GuildMember | User) {
	return member.id !== member.client.user!.id;
}

const runningUnderPm2 = Reflect.has(process.env, 'PM2_HOME');
const enableHmr = false;

const client = new HighlightClient({
	presence: {
		activities: [
			{
				name: 'v3 is live! - Watching messages fly by!',
				type: ActivityType.Custom,
			},
		],
	},
	defaultPrefix: [
		// Common prefixes from DB dump. I cannot wait to drop these in v4
		',',
		'!',
		'?.',
		'?',
		'.',
		'^',
		'=',
		'>',
		'h!',
		'h.',
	],
	intents: new IntentsBitField([
		GatewayIntentBits.Guilds,
		GatewayIntentBits.GuildMessages,
		GatewayIntentBits.GuildMessageReactions,
		// TODO: lets see how many people will notice the lack of this
		// GatewayIntentBits.GuildMessageTyping,
		GatewayIntentBits.DirectMessages,
		GatewayIntentBits.MessageContent,
	]),
	makeCache: Options.cacheWithLimits({
		MessageManager: {
			maxSize: 50,
		},
		UserManager: {
			maxSize: 200,
			keepOverLimit: (user) => user.id === user.client.user!.id,
		},
		GuildMemberManager: {
			maxSize: 200,
			keepOverLimit: (member) => member.user.id === member.client.user!.id,
		},
		// Useless props for the bot
		GuildEmojiManager: { maxSize: 0 },
		GuildStickerManager: { maxSize: 0 },
	}),
	sweepers: {
		// Members, users and messages are needed for the bot to function
		guildMembers: {
			interval: (Time.Minute * 15) / 1_000,
			// Sweep all members except the bot member
			filter: () => clientUserFilter,
		},
		users: {
			interval: (Time.Minute * 15) / 1_000,
			// Sweep all users except the bot user
			filter: () => clientUserFilter,
		},
		messages: {
			interval: (Time.Minute * 5) / 1_000,
			lifetime: (Time.Minute * 15) / 1_000,
		},
	},
	caseInsensitiveCommands: true,
	logger: {
		depth: 2,
		level: resolveLogLevel(),
	},
	// Reloads pieces when their compiled output changes, so `pnpm dev` picks up edits without a restart
	hmr: {
		enabled: !runningUnderPm2 && enableHmr,
		awaitWriteFinish: { stabilityThreshold: 200, pollInterval: 50 },
	},
	loadMessageCommandListeners: true,
	loadDefaultErrorListeners: false,
});

// Graceful shutdown
for (const event of [
	'SIGTERM', //
	'SIGINT',
] as const)
	process.on(event, async () => {
		container.logger.info(`${event} signal received, shutting down...`);
		await client.destroy();
	});

try {
	await client.login();
} catch (error) {
	container.logger.fatal(container.colors.redBright('Failed to start Highlight'));
	container.logger.error((error as Error).message);
	await client.destroy();
}
