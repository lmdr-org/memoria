import { renderArticle } from '#lib/server/article.ts';
import type { RequestHandler } from './$types';

/** The article editor's preview: the text as its page will show it. */
export const POST: RequestHandler = async ({ request, locals }) => {
	if (!locals.user) return Response.json({ error: 'Sign in to preview.' }, { status: 401 });
	const body = await request.json().catch(() => null);
	if (!body || typeof body.markdown !== 'string')
		return Response.json({ error: 'Send { "markdown": "…" }.' }, { status: 400 });
	if (body.markdown.length > 100_000)
		return Response.json({ error: 'The text is limited to 100,000 characters.' }, { status: 413 });
	return Response.json(renderArticle(body.markdown.replace(/\r\n?/g, '\n')));
};
