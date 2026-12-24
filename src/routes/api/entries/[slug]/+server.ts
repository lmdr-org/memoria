import { getMachineEntry } from '#lib/server/entries.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ params, url }) => {
	const m = getMachineEntry(params.slug);
	if (!m) return Response.json({ error: 'No reviewed revision of this entry.' }, { status: 404 });
	return Response.json(
		{
			slug: m.slug,
			kind: m.kind,
			space: m.space,
			revision: m.number,
			sha256: m.hash,
			tokens: m.tokens,
			reviewedBy: m.reviewers,
			reviewedAt: m.reviewedAt,
			markdown: `${url.origin}/e/${m.slug}.md`,
			...m.content
		},
		{ headers: { 'cache-control': 'private, max-age=60' } }
	);
};
