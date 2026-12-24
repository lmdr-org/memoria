import { error } from '@sveltejs/kit';
import { contentOf, getEntryPage } from '#lib/server/entries.ts';
import { fromContent } from '#lib/server/form.ts';
import { importAction, proposeAction } from '#lib/server/proposeAction.ts';
import { editorContext } from '#lib/server/editor.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params, locals }) => {
	const found = getEntryPage(params.slug);
	if (!found) error(404, 'No entry uses this slug.');
	// Start from your own revision in review if there is one, else from what readers see.
	const own = locals.user
		? found.history.find((h) => h.status === 'pending' && h.author.id === locals.user!.id)
		: undefined;
	const base = own ?? found.current ?? found.revision;
	return {
		signedIn: !!locals.user,
		...editorContext(),
		slug: found.entry.slug,
		kind: found.entry.kind,
		base: { number: base.number, own: !!own, title: base.title },
		initial: fromContent(
			found.entry.kind,
			found.space.slug,
			contentOf(base),
			found.entry.slug,
			own ? own.id : found.entry.currentRevisionId
		)
	};
};

export const actions = {
	check: (event) => proposeAction(event, 'check', event.params.slug),
	submit: (event) => proposeAction(event, 'submit', event.params.slug),
	import: (event) => importAction(event, event.params.slug)
} satisfies Actions;
