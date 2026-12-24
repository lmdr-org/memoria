import { fileMarkdown } from '#lib/server/importing.ts';
import { localPath } from '#lib/server/entries.ts';
import { LOCAL } from '#lib/server/local/mode.ts';
import type { RequestHandler } from './$types';

/**
 * Files one entry written in Memoria Markdown, as the token's owner. The body
 * is the Markdown itself (text/markdown), or JSON: { "markdown": "…", "message": "…" }.
 */
export const POST: RequestHandler = async ({ request, locals, url }) => {
	const author = locals.user;
	if (!author)
		return Response.json(
			{ error: 'Send an API token as "Authorization: Bearer <token>"; create one under Settings.' },
			{ status: 401, headers: { 'www-authenticate': 'Bearer realm="memoria"' } }
		);

	let src: string;
	let message: string | null = url.searchParams.get('message');
	if ((request.headers.get('content-type') ?? '').includes('json')) {
		const body = await request.json().catch(() => null);
		if (!body || typeof body.markdown !== 'string')
			return Response.json({ error: 'Send { "markdown": "…" }.' }, { status: 400 });
		src = body.markdown;
		if (typeof body.message === 'string') message = body.message;
	} else src = await request.text();
	if (!src.trim()) return Response.json({ error: 'The body is empty.' }, { status: 400 });

	const filed = fileMarkdown(author, src, message);
	if (!filed.ok) {
		const { status, error, issues, findings, warnings } = filed;
		return Response.json({ error, issues, findings, warnings }, { status });
	}
	const { entry, revision, immediate, warnings } = filed;
	return Response.json(
		{
			slug: entry.slug,
			kind: entry.kind,
			revision: revision.number,
			status: revision.status,
			live: immediate,
			// Local mode: the file to commit; review happens in git.
			...(LOCAL ? { file: localPath(entry.slug) } : { review: `${url.origin}/r/${revision.id}` }),
			entry: `${url.origin}/e/${entry.slug}`,
			flags: revision.lint,
			warnings
		},
		{ status: 201 }
	);
};
