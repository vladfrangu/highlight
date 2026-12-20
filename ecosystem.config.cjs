const { join } = require('node:path');

// Info keeps Prisma query logging off, it only runs at debug
const env = { NODE_ENV: 'production', LOG_LEVEL: 'info' };

module.exports = {
	apps: [
		{
			name: 'highlight-bot',
			cwd: join(__dirname, 'apps/bot'),
			script: 'dist/Highlight.js',
			env,
		},
		{
			name: 'highlight-maintenance',
			cwd: join(__dirname, 'apps/maintenance'),
			script: 'dist/index.js',
			// Lets a cleanup run that is in flight finish before PM2 kills the process
			kill_timeout: 30_000,
			env,
		},
	],
};
