import { contentOf, getEntryPage } from '#lib/server/entries.ts';
import { MARKDOWN } from '#lib/server/machine.ts';
import { serializeMemoriaMarkdown, serializeTranslation } from '#lib/server/memoria-md.ts';
import { isTranslationLang } from '#lib/entry.ts';
import type { RequestHandler } from './$types';

/**
 * An entry as Memoria Markdown, to edit and import again: the revision people
 * see, or ?r=N. Its front matter names the revision, so a stale edit is caught.
 * This is the editing source, not what agents should rely on: unreviewed
 * revisions come out too, and the header says so. ?lang=fr gives its French
 * translation as its own file, slug.fr.md.
 */
export const GET: RequestHandler = ({ params, url }) => {
	const r = url.searchParams.get('r');
	const n = r === null ? undefined : Number(r.replace(/^r/i, ''));
	const found = n === undefined || Number.isInteger(n) ? getEntryPage(params.slug, n) : null;
	if (!found)
		return new Response(`No entry "${params.slug}"${r ? ` at r${r}` : ''}.\n`, { status: 404 });
	const { entry: e, space, revision } = found;
	const lang = url.searchParams.get('lang');
	const c = contentOf(revision);
	const t = isTranslationLang(lang) ? c.translations[lang] : undefined;
	if (lang && lang !== 'en' && !t)
		return new Response(`"${params.slug}" has no translation into ${lang}.\n`, { status: 404 });
	const md = t
		? serializeTranslation(e.kind, t, {
				slug: e.slug,
				lang: lang as 'fr',
				revision: revision.number
			})
		: serializeMemoriaMarkdown(e.kind, c, {
				slug: e.slug,
				space: space.slug,
				revision: revision.number
			});
	return new Response(md, {
		headers: {
			'content-type': MARKDOWN,
			'content-disposition': `inline; filename="${e.slug}${t ? `.${lang}` : ''}.md"`,
			'cache-control': 'private, no-cache',
			'x-memoria-revision': `r${revision.number}`,
			'x-memoria-reviewed': revision.reviewedAt ? 'yes' : 'no'
		}
	});
};
