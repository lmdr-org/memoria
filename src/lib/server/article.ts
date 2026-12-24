import type { Lang } from '#lib/entry.ts';
import { articleParts } from './content.ts';
import { titleOf } from './entries.ts';
import { frenchSpaces, renderMarkdown, resolveWikiLinks } from './markdown.ts';

/** An article as people read it: its lead, then one numbered section per ## part. */
export function renderArticle(body: string, lang: Lang = 'en') {
	const typo = lang === 'fr' ? frenchSpaces : (s: string) => s;
	const html = (s: string) =>
		typo(resolveWikiLinks(renderMarkdown(s), (slug) => titleOf(slug, lang)));
	const { lead, parts } = articleParts(body);
	return {
		lead: html(lead),
		parts: parts.map((x) => ({ id: x.id, title: typo(x.title), html: html(x.body) }))
	};
}

export type RenderedArticle = ReturnType<typeof renderArticle>;
