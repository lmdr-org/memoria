import { getMachineEntry, machineMarkdown } from '#lib/server/entries.ts';
import { MARKDOWN } from '#lib/server/machine.ts';
import { LOCAL } from '#lib/server/local/mode.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ params, url, request }) => {
	const m = getMachineEntry(params.slug);
	if (!m) {
		return new Response(
			LOCAL
				? `No entry "${params.slug}". If its file exists, it does not load: ${url.origin}/ lists why.\n`
				: `No reviewed revision of "${params.slug}". If it exists, it is still in review: ${url.origin}/e/${params.slug}\n`,
			{ status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } }
		);
	}
	const full = url.searchParams.has('full');
	// Datasheets: only the sections asked for, as ?section=a,b.
	const sections = url.searchParams
		.getAll('section')
		.flatMap((s) => s.split(','))
		.map((s) => s.trim())
		.filter(Boolean);
	const etag = `"${m.hash.slice(0, 16)}${full ? '-full' : ''}${sections.length ? `-${sections.join('.')}` : ''}"`;
	const headers = {
		'content-type': MARKDOWN,
		'cache-control': 'private, max-age=60',
		etag,
		'x-memoria-revision': `r${m.number}`,
		'x-memoria-sha256': m.hash
	};
	if (request.headers.get('if-none-match') === etag)
		return new Response(null, { status: 304, headers });
	return new Response(machineMarkdown(m, { full, sections }), { headers });
};
