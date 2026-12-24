import { projectsGraph } from '#lib/server/entries.ts';
import { readingLang } from '#lib/server/lang.ts';
import { layoutProjects } from '#lib/graph.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = (event) => {
	const projects = projectsGraph(readingLang(event));
	const used = new Set(projects.flatMap((p) => p.uses.map((u) => u.project)));
	const suites = new Set(projects.map((p) => p.partOf).filter(Boolean));
	return {
		layout: layoutProjects(projects),
		count: projects.length,
		relations: projects.reduce((n, p) => n + p.uses.length + (p.partOf ? 1 : 0), 0),
		// Projects the graph says nothing about yet: their datasheets name no relation.
		untied: projects
			.filter((p) => !p.uses.length && !p.partOf && !used.has(p.slug) && !suites.has(p.slug))
			.map((p) => ({ slug: p.slug, title: p.title }))
	};
};
