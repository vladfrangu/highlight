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
