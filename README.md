# Highlight

<div align="center">
	<p>
		<a href="https://discord.gg/C6D9bge">
			<img src="https://discordapp.com/api/guilds/479665229396049920/embed.png" alt="Discord" />
		</a>
		<a href="https://www.patreon.com/kingdgrizzle">
			<img src="https://img.shields.io/badge/donate-patreon-F96854.svg" alt="Patreon" />
		</a>
	</p>
</div>

A simple to use highlight bot made using klasa and discord.js.

## Installation

Clone this repository, make sure you have git installed and run

```bash
pnpm install
```

Copy `.env.example` to `.env` and fill in the values. Generating the Prisma client needs a running database; `docker compose up -d` starts one that matches `.env.example`. Then run:

```bash
pnpm prisma migrate deploy
pnpm generate
pnpm build
node .
```

## Development

```bash
pnpm dev
```

This builds once, then keeps `tsc` watching alongside the bot. Commands, listeners, preconditions and interaction handlers are reloaded in place when their compiled file changes, and reloaded commands are re-registered with Discord. Changes under `src/lib` are not hot reloaded; restart the bot for those.
