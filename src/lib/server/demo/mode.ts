import { redirect, type RequestEvent } from '@sveltejs/kit';
import { MEMORIA_DEMO, MEMORIA_DIR } from '$app/env/private';

/**
 * The demonstration: an invented organisation, seeded in memory at start, that
 * anyone can read and nobody can change. A project's folder wins over it.
 */
export const DEMO = MEMORIA_DEMO && !MEMORIA_DIR;

/** Pages that lead to an account or to a change: the tour answers instead. */
const NOT_IN_DEMO =
	/^\/(login|logout|join|reset|setup|admin|settings|propose)(\/|$)|^\/e\/[^/]+\/(edit|translate)(\/|$)/;

const READ_ONLY = 'This is a demonstration: it can be read, not changed.\n';

/**
 * What the demonstration refuses, or null. MCP calls are POSTs that read; the
 * tools that write already refuse a caller without an account, and here nobody
 * has one.
 */
export function demoRefusal({ request, url }: Pick<RequestEvent, 'request' | 'url'>) {
	const reads = request.method === 'GET' || request.method === 'HEAD';
	if (!reads && url.pathname !== '/mcp')
		return new Response(READ_ONLY, {
			status: 403,
			headers: { 'content-type': 'text/plain; charset=utf-8' }
		});
	if (NOT_IN_DEMO.test(url.pathname)) redirect(303, '/tour');
	return null;
}
