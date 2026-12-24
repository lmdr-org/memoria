import { okfFiles } from '#lib/server/entries.ts';
import { zip } from '#lib/server/zip.ts';
import type { RequestHandler } from './$types';

/** Every reviewed entry as an Open Knowledge Format bundle, for tools other than Memoria. */
export const GET: RequestHandler = () =>
	new Response(zip(okfFiles()), {
		headers: {
			'content-type': 'application/zip',
			'content-disposition': 'attachment; filename="okf.zip"',
			'cache-control': 'private, max-age=60'
		}
	});
