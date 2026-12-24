import { formatDate } from '#lib/entry.ts';
import type { ListedEntry } from './entries.ts';

/** Rows for EntryTable. */
export const tableRows = (rows: ListedEntry[]) =>
	rows.map((r) => ({
		slug: r.slug,
		kind: r.kind,
		space: r.space,
		title: r.title,
		lang: r.lang,
		appliesTo: r.environment
			.slice(0, 2)
			.map((e) => `${e.component} ${e.version}`)
			.join('; '),
		tokens: r.tokens,
		number: r.number,
		state: r.state,
		updated: formatDate(r.updatedAt)
	}));
