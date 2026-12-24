import { recentChanges } from '#lib/server/entries.ts';
import { formatDate } from '#lib/entry.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => ({
	changes: recentChanges(150).map((c) => ({ ...c, date: formatDate(c.createdAt) }))
});
