import { error } from '@sveltejs/kit';
import { projectGraph } from '#lib/server/entries.ts';
import { readingLang } from '#lib/server/lang.ts';
import { layoutProject } from '#lib/graph.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = (event) => {
	const input = projectGraph(event.params.slug, readingLang(event));
	if (!input) error(404, 'No project datasheet uses this slug.');
	const layout = layoutProject(input);
	return {
		slug: input.project.slug,
		title: input.project.title,
		summary: input.project.summary,
		layout,
		uses: input.project.uses,
		partOf: input.project.partOf
	};
};
