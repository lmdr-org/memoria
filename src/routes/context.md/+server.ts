import { contextMarkdown, projectsMarkdown } from '#lib/server/entries.ts';
import { MARKDOWN } from '#lib/server/machine.ts';
import { getSettings } from '#lib/server/settings.ts';
import type { RequestHandler } from './$types';

/** What an agent needs to start work in a project, in one fetch: ?project=slug&tags=a,b. */
export const GET: RequestHandler = ({ url }) => {
	const project = url.searchParams.get('project')?.trim().toLowerCase() ?? '';
	const tags = (url.searchParams.get('tags') ?? '')
		.split(',')
		.map((t) => t.trim().toLowerCase())
		.filter(Boolean);
	const name = getSettings().name;
	return new Response(project ? contextMarkdown(project, tags, name) : projectsMarkdown(name), {
		headers: { 'content-type': MARKDOWN, 'cache-control': 'private, max-age=60' }
	});
};
