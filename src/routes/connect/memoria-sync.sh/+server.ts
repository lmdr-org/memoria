import script from '../../../../scripts/memoria-sync.sh?raw';
import type { RequestHandler } from './$types';

/** The sync command, with this instance as its default: memoria-sync in any repository. */
export const GET: RequestHandler = ({ url }) =>
	new Response(
		script.replace(
			'MEMORIA_URL="${MEMORIA_URL:-}"',
			`MEMORIA_URL="\${MEMORIA_URL:-${url.origin}}"`
		),
		{
			headers: {
				'content-type': 'text/x-shellscript; charset=utf-8',
				'content-disposition': 'attachment; filename="memoria-sync"'
			}
		}
	);
