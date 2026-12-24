import { listEntries, listProjects, listSpaces, quorumFor } from './entries.ts';
import { getSettings } from './settings.ts';

/** What every editor page needs besides the values. */
export function editorContext() {
	return {
		spaces: listSpaces().map((s) => ({ slug: s.slug, name: s.name, owners: s.owners.length })),
		// Project datasheets, for the "belongs to" field.
		projects: listProjects(),
		// Every entry people can see, for completing [[links]] in an article.
		linkables: listEntries().map((e) => ({ slug: e.slug, title: e.title })),
		quorum: {
			article: quorumFor('article'),
			recipe: quorumFor('recipe'),
			standard: quorumFor('standard'),
			skill: quorumFor('skill'),
			datasheet: quorumFor('datasheet'),
			plan: quorumFor('plan')
		},
		recipeImmediate: getSettings().recipePublishing === 'immediate'
	};
}
