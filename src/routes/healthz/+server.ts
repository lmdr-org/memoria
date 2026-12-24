import { sqlite } from '#lib/server/db/index.ts';
import type { RequestHandler } from './$types';

/** For the orchestrator's probes: answers before setup and without an account. */
export const GET: RequestHandler = () => {
	try {
		sqlite.prepare('SELECT 1').get();
		return new Response('ok\n', { headers: { 'cache-control': 'no-store' } });
	} catch {
		return new Response('database unavailable\n', { status: 503 });
	}
};
