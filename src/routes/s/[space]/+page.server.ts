import { error } from '@sveltejs/kit';
import { getSpace, listEntries, ownersOf } from '#lib/server/entries.ts';
import { tableRows } from '#lib/server/listing.ts';
import { readingLang } from '#lib/server/lang.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = (event) => {
	const { params } = event;
	const s = getSpace(params.space);
	if (!s) error(404, 'No space uses this name.');
	return {
		space: { slug: s.slug, name: s.name, description: s.description },
		owners: ownersOf(s.id).map((o) => o.handle),
		rows: tableRows(listEntries({ space: s.slug, lang: readingLang(event) }))
	};
};
