import { emptyValues } from '#lib/server/form.ts';
import { importAction, proposeAction } from '#lib/server/proposeAction.ts';
import { editorContext } from '#lib/server/editor.ts';
import { getSpace, DEFAULT_SPACE } from '#lib/server/entries.ts';
import { KINDS, type Kind } from '#lib/entry.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url }) => {
	const k = url.searchParams.get('kind');
	const kind = (KINDS as string[]).includes(k ?? '') ? (k as Kind) : 'recipe';
	const space = getSpace(url.searchParams.get('space') ?? '')?.slug ?? DEFAULT_SPACE;
	const initial = emptyValues(
		kind,
		space,
		url.searchParams.get('title')?.slice(0, 100) ?? '',
		url.searchParams.get('slug')?.slice(0, 64) ?? ''
	);
	// "Start a plan" from a project names that project.
	initial.project = url.searchParams.get('project')?.slice(0, 64) ?? '';
	return { signedIn: !!locals.user, ...editorContext(), initial };
};

export const actions = {
	check: (event) => proposeAction(event, 'check'),
	submit: (event) => proposeAction(event, 'submit'),
	import: (event) => importAction(event)
} satisfies Actions;
