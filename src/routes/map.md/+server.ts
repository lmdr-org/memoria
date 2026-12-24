import { mapMarkdown } from '#lib/server/entries.ts';
import { MARKDOWN } from '#lib/server/machine.ts';
import { getSettings } from '#lib/server/settings.ts';
import type { RequestHandler } from './$types';

/** Every project and its features, one line each; ?q= keeps the datasheets that match. */
export const GET: RequestHandler = ({ url }) =>
	new Response(mapMarkdown(url.searchParams.get('q')?.slice(0, 200) ?? '', getSettings().name), {
		headers: { 'content-type': MARKDOWN, 'cache-control': 'private, max-age=60' }
	});
