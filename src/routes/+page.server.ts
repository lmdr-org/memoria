import { allTags, firstSteps, listEntries, listSpaces } from '#lib/server/entries.ts';
import { isAdmin } from '#lib/server/auth.ts';
import { LOCAL } from '#lib/server/local/mode.ts';
import { tableRows } from '#lib/server/listing.ts';
import { readingLang } from '#lib/server/lang.ts';
import { KINDS, TRANSLATION_LANGS, translatable, type Kind } from '#lib/entry.ts';
import { localProblems, localWarnings } from '#lib/server/local/sync.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = (event) => {
	const { url } = event;
	const viewer = event.locals.user;
	const steps = !LOCAL && viewer && isAdmin(viewer) ? firstSteps(viewer) : null;
	const lang = readingLang(event);
	const q = url.searchParams.get('q')?.trim().slice(0, 200) ?? '';
	const tag = url.searchParams.get('tag')?.trim().toLowerCase() || '';
	const k = url.searchParams.get('kind');
	const kind = (KINDS as string[]).includes(k ?? '') ? (k as Kind) : undefined;
	const all = listEntries({ lang });
	const rows = q || tag || kind ? listEntries({ q, tag, kind, lang }) : all;
	const readable = all.filter((r) => translatable(r.kind));
	return {
		// For admins of a new instance, until its agents read a standard.
		firstSteps: steps?.done ? null : steps,
		q,
		tag,
		kind: kind ?? null,
		lang,
		// Tags of the type shown, most used first.
		tags: allTags({ kind }),
		spaces: listSpaces().map((s) => ({ slug: s.slug, name: s.name, entries: s.entries })),
		total: all.length,
		byKind: Object.fromEntries(
			KINDS.map((k) => [k, all.filter((r) => r.kind === k).length])
		) as Record<Kind, number>,
		// How much people can read in each language: articles and datasheets only.
		translated: {
			of: readable.length,
			...Object.fromEntries(
				TRANSLATION_LANGS.map((l) => [l, readable.filter((r) => r.langs.includes(l)).length])
			)
		} as { of: number } & Record<(typeof TRANSLATION_LANGS)[number], number>,
		rows: tableRows(rows),
		// Local mode: files that did not load, so nobody is served them.
		problems: localProblems(),
		// And those that did, with a head other tools refuse.
		warnings: localWarnings()
	};
};
