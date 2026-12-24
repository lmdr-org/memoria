import { syncFromArchive } from '#lib/server/sync.ts';
import type { RequestHandler } from './$types';

/**
 * A repository's CI sends its .memoria/ folder after a merge:
 *   tar -c -C .memoria . | curl --data-binary @- -H "Content-Type: application/x-tar" \
 *     -H "Authorization: Bearer $MEMORIA_SYNC_TOKEN" "$MEMORIA_URL/api/sync?space=…&commit=…"
 * Valid files are applied even when others are not; any problem answers 422,
 * so the job fails and someone looks. `warnings` names files that were applied
 * all the same, and the job passes.
 */
export const POST: RequestHandler = async ({ request, locals, url }) => {
	if (!locals.user)
		return Response.json(
			{ error: 'Send the space’s sync token as "Authorization: Bearer <token>".' },
			{ status: 401, headers: { 'www-authenticate': 'Bearer realm="memoria"' } }
		);
	const space = url.searchParams.get('space')?.trim().toLowerCase();
	if (!space) return Response.json({ error: 'Name the space: ?space=<slug>.' }, { status: 400 });
	const body = new Uint8Array(await request.arrayBuffer());
	if (!body.length) return Response.json({ error: 'The body is empty.' }, { status: 400 });

	const result = syncFromArchive(locals.user, space, body, {
		commit: url.searchParams.get('commit')?.slice(0, 64) ?? undefined,
		source: url.searchParams.get('source')?.slice(0, 300) ?? undefined
	});
	if (!result.ok) return Response.json({ error: result.error }, { status: result.status });
	const { ok: _ok, ...report } = result;
	void _ok;
	return Response.json(report, { status: report.problems.length ? 422 : 200 });
};
