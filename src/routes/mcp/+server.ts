import { handleMcp } from '#lib/server/mcp.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = ({ request, url, locals }) =>
	handleMcp(request, url.origin, locals.user);

// Stateless server: no event stream to open, no session to close.
const notAllowed = () =>
	new Response('Use POST with a JSON-RPC message.\n', { status: 405, headers: { allow: 'POST' } });
export const GET: RequestHandler = notAllowed;
export const DELETE: RequestHandler = notAllowed;
