import { standardsFor, standardsMarkdown } from '#lib/server/entries.ts';
import { MARKDOWN } from '#lib/server/machine.ts';
import { getSettings } from '#lib/server/settings.ts';
import type { RequestHandler } from './$types';

/** Every reviewed standard for a stack, in one fetch: /standards.md?tags=typescript,sveltekit */
export const GET: RequestHandler = ({ url }) => {
	const tags = (url.searchParams.get('tags') ?? '').split(/[,\s]+/).filter(Boolean);
	const space = url.searchParams.get('space') ?? undefined;
	return new Response(standardsMarkdown(standardsFor({ tags, space }), tags, getSettings().name), {
		headers: { 'content-type': MARKDOWN, 'cache-control': 'private, max-age=60' }
	});
};
