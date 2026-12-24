import { searchMachine } from '#lib/server/entries.ts';
import { KINDS, type Kind } from '#lib/entry.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ url }) => {
	const q = url.searchParams.get('q')?.trim() ?? '';
	const k = url.searchParams.get('kind');
	const kind = (KINDS as string[]).includes(k ?? '') ? (k as Kind) : undefined;
	const limit = Math.min(20, Math.max(1, Number(url.searchParams.get('limit')) || 8));
	const results = q
		? searchMachine(q, limit, kind).map((m) => ({
				slug: m.slug,
				kind: m.kind,
				space: m.space,
				title: m.content.title,
				summary: m.content.summary,
				tokens: m.tokens,
				revision: m.number,
				sha256: m.hash,
				markdown: `${url.origin}/e/${m.slug}.md`
			}))
		: [];
	return Response.json(
		{ query: q, results },
		{ headers: { 'cache-control': 'private, max-age=60' } }
	);
};
