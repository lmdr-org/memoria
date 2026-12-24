import { projectsOverview } from '#lib/server/entries.ts';
import { readingLang } from '#lib/server/lang.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = (event) => projectsOverview(readingLang(event));
