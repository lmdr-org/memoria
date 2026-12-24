import { ActionError, listSpaces, saveSpace } from '#lib/server/entries.ts';
import { LOCAL } from '#lib/server/local/mode.ts';
import type { RequestHandler } from './$types';

/** Every space, so an agent filing an entry can ask the user which one fits. */
export const GET: RequestHandler = () =>
	Response.json(
		{
			spaces: listSpaces().map((s) => ({
				slug: s.slug,
				name: s.name,
				description: s.description,
				entries: s.entries,
				owners: s.owners.map((o) => o.handle)
			}))
		},
		{ headers: { 'cache-control': 'private, max-age=60' } }
	);

/**
 * Creates a space, as under Admin, Spaces: admins only. The body is JSON:
 * { "slug": "…", "name": "…", "description": "…", "owners": ["handle"] }.
 */
export const POST: RequestHandler = async ({ request, locals }) => {
	if (LOCAL)
		return Response.json(
			{ error: 'A local Memoria has no spaces to create: name one in a file’s space: line.' },
			{ status: 400 }
		);
	if (!locals.user)
		return Response.json(
			{ error: 'Send an API token as "Authorization: Bearer <token>"; create one under Settings.' },
			{ status: 401, headers: { 'www-authenticate': 'Bearer realm="memoria"' } }
		);
	const body = await request.json().catch(() => null);
	if (!body || typeof body.slug !== 'string' || typeof body.name !== 'string')
		return Response.json({ error: 'Send { "slug": "…", "name": "…" }.' }, { status: 400 });
	try {
		const s = saveSpace(locals.user, {
			slug: body.slug,
			name: body.name,
			description: typeof body.description === 'string' ? body.description : '',
			owners: Array.isArray(body.owners) ? body.owners.map(String) : []
		});
		return Response.json(
			{ slug: s.slug, name: s.name, description: s.description },
			{ status: 201 }
		);
	} catch (e) {
		if (e instanceof ActionError) return Response.json({ error: e.message }, { status: e.status });
		throw e;
	}
};
