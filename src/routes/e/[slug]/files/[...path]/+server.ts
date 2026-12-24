import { getMachineEntry } from '#lib/server/entries.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ params }) => {
	const m = getMachineEntry(params.slug);
	const file =
		m?.kind === 'skill' ? m.content.files.find((f) => f.path === params.path) : undefined;
	if (!file) return new Response('No such file in a reviewed skill.\n', { status: 404 });
	// Always plain text: these files are read or saved, never rendered by the browser.
	return new Response(file.content, {
		headers: {
			'content-type': 'text/plain; charset=utf-8',
			'content-disposition': `inline; filename="${file.path.split('/').pop()}"`,
			'cache-control': 'private, max-age=60'
		}
	});
};
