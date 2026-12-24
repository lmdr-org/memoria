import { MARKDOWN, llmsFull } from '#lib/server/machine.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ url }) =>
	new Response(llmsFull(url.origin), {
		headers: { 'content-type': MARKDOWN, 'cache-control': 'private, max-age=60' }
	});
