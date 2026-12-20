#!/usr/bin/env bash
# Sets up PM2 on a host: installs PM2 and pm2-logrotate, bounds how long logs are kept,
# then starts the bot and the maintenance process from ecosystem.config.cjs.
# Running it again on a configured host changes nothing.
set -euo pipefail

# How long rotated host logs are kept. Privacy Policy section 4 allows up to 365 days.
LOG_RETENTION_DAYS=90

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ECOSYSTEM_FILE="$ROOT_DIR/ecosystem.config.cjs"
PM2_DIR="${PM2_HOME:-$HOME/.pm2}"
APPS=(highlight-bot highlight-maintenance)
ENTRY_FILES=(apps/bot/dist/Highlight.js apps/maintenance/dist/index.js)

for entry in "${ENTRY_FILES[@]}"; do
	if [[ ! -f "$ROOT_DIR/$entry" ]]; then
		echo "Missing $entry. Run 'pnpm install && pnpm migrate:deploy && pnpm generate && pnpm build' first." >&2
		exit 1
	fi
done

if ! command -v pm2 >/dev/null 2>&1; then
	echo "Installing PM2"
	npm install --global pm2
fi

if [[ ! -d "$PM2_DIR/modules/pm2-logrotate" ]]; then
	echo "Installing pm2-logrotate"
	pm2 install pm2-logrotate
fi

# Prints the value PM2 has stored for a pm2-logrotate setting, or nothing when it is unset
logrotate_get() {
	node -e '
		const { readFileSync } = require("node:fs");
		let stored = {};
		try {
			stored = JSON.parse(readFileSync(process.argv[1], "utf8"));
		} catch {}
		process.stdout.write(String(stored["pm2-logrotate"]?.[process.argv[2]] ?? ""));
	' "$PM2_DIR/module_conf.json" "$1"
}

# `pm2 set` restarts the module, so it only runs when the stored value differs
logrotate_set() {
	if [[ "$(logrotate_get "$1")" != "$2" ]]; then
		echo "Setting pm2-logrotate:$1 to $2"
		pm2 set "pm2-logrotate:$1" "$2"
	fi
}

# One rotated file per day and log, so keeping this many files keeps this many days
logrotate_set rotateInterval '0 0 * * *'
logrotate_set compress true
logrotate_set retain "$LOG_RETENTION_DAYS"

for app in "${APPS[@]}"; do
	if ! pm2 describe "$app" >/dev/null 2>&1; then
		pm2 start "$ECOSYSTEM_FILE" --only "$app"
	fi
done

# Stores the process list, which PM2 restores on boot once 'pm2 startup' has been set up
pm2 save

echo "Done. Check the log rotation settings with 'pm2 conf pm2-logrotate'."
echo "If this host has no PM2 boot hook yet, run 'pm2 startup' once and follow its instructions."
