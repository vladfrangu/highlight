import { useErrorWebhook } from '@highlight/common/useErrorWebhook';

const MAX_STACK_LENGTH = 1_500;

export async function reportTaskError(taskName: string, error: unknown) {
	const stack = error instanceof Error ? (error.stack ?? error.message) : String(error);

	await useErrorWebhook().send({
		content: [
			`Maintenance task \`${taskName}\` failed, take a look @here!`,
			`\`\`\`\n${stack.slice(0, MAX_STACK_LENGTH).replaceAll('```', "'''")}\n\`\`\``,
		].join('\n'),
	});
}
