# Highlight

<div align="center">
	<p>
		<a href="https://discord.gg/C6D9bge">
			<img src="https://discordapp.com/api/guilds/479665229396049920/embed.png" alt="Discord" />
		</a>
		<a href="https://github.com/sponsors/vladfrangu">
			<img src="https://img.shields.io/badge/sponsor-github-EA4AAA.svg" alt="GitHub Sponsors" />
		</a>
	</p>
</div>

A simple to use highlight bot made using klasa and discord.js.

## Telling your members

Highlight reads every message posted in a server it is in, including messages from members who never use it, to notify the members who follow a word or pattern. The [Terms of Service](/docs/TERMS_OF_SERVICE.md) require server staff to tell their members. You can paste this into a rules or information channel:

```
This server uses Highlight. It reads messages posted here so it can DM members who follow a word or phrase when someone says it. A notification can include your message and your name, and goes only to members who can already see the channel. Highlight does not keep message text.
To stop your messages from being read or included, run /highlight opt-out. You can also email highlight-gdpr@vladfrangu.dev with your user ID.
Privacy Policy: https://github.com/vladfrangu/highlight/blob/main/docs/PRIVACY_POLICY.md
```

## Layout

This repository is a pnpm workspace:

- `apps/bot`: the Discord bot.
- `apps/maintenance`: scheduled database cleanup, run as its own process. It only talks to the database.
- `packages/database`: the Prisma schema, migrations and generated client.
- `packages/common`: environment loading, logger setup and the error webhook, shared by the apps.
- `docs/`: the Terms of Service and Privacy Policy.

## Installation

Clone this repository, make sure you have git installed and run

```bash
pnpm install
```

Copy `.env.example` to `.env` in the repository root and fill in the values. Generating the Prisma client needs a running database; `docker compose up -d` starts one that matches `.env.example`. Then run:

```bash
pnpm migrate:deploy
pnpm generate
pnpm build
pnpm --filter highlight-bot start
```

## Development

```bash
pnpm dev
```

This builds once, then keeps `tsc` watching alongside the bot. Commands, listeners, preconditions and interaction handlers are reloaded in place when their compiled file changes, and reloaded commands are re-registered with Discord. Changes under `apps/bot/src/lib` are not hot reloaded; restart the bot for those. Changes under `packages/` need `pnpm build:packages` and a restart.

`pnpm lint`, `pnpm typecheck` and `pnpm test` run across the whole workspace. The maintenance tests need the database from `docker compose up -d`; they create and drop their own `highlight_maintenance_test` database, so they never touch your data. Linting and typechecking read the built shared packages, so run `pnpm build:packages` first on a fresh checkout.
