import { listMachineEntries } from '#lib/server/entries.ts';
import { MARKDOWN, llmsIndex } from '#lib/server/machine.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ url }) =>
	new Response(llmsIndex(url.origin, listMachineEntries()), {
		headers: { 'content-type': MARKDOWN, 'cache-control': 'private, max-age=60' }
	});
