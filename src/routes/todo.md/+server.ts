import { todoMarkdown } from '#lib/server/entries.ts';
import { MARKDOWN } from '#lib/server/machine.ts';
import { getSettings } from '#lib/server/settings.ts';
import type { RequestHandler } from './$types';

/** The open tasks of reviewed plans, one line each; ?project= and ?who= narrow them. */
export const GET: RequestHandler = ({ url }) => {
	const project = url.searchParams.get('project')?.trim().toLowerCase().slice(0, 64) || undefined;
	const who =
		url.searchParams.get('who')?.trim().toLowerCase().replace(/^@/, '').slice(0, 30) || undefined;
	return new Response(todoMarkdown({ project, who }, getSettings().name), {
		headers: { 'content-type': MARKDOWN, 'cache-control': 'private, max-age=30' }
	});
};
