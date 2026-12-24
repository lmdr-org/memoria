import { fail, redirect } from '@sveltejs/kit';
import { createApiToken } from '#lib/server/auth.ts';
import { allTags, listMachineEntries, listProjects } from '#lib/server/entries.ts';
import { getSettings, serverName } from '#lib/server/settings.ts';
import { LOCAL, localConfig } from '#lib/server/local/mode.ts';
import { MEMORIA_IMAGE } from '$app/env/private';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	const served = listMachineEntries();
	return {
		signedIn: !!locals.user,
		needsToken: getSettings().visibility === 'members',
		// The MCP server and skill name, distinct per Memoria so several can be connected.
		server: serverName(),
		projects: listProjects(),
		image: MEMORIA_IMAGE,
		dir: LOCAL ? localConfig().dir : '.memoria',
		counts: {
			standards: served.filter((m) => m.kind === 'standard').length,
			recipes: served.filter((m) => m.kind === 'recipe').length,
			skills: served.filter((m) => m.kind === 'skill').length
		},
		tags: allTags()
			.map((t) => t.tag)
			.filter((t) => t !== 'all')
			.slice(0, 30)
	};
};

export const actions = {
	token: async ({ request, locals }) => {
		if (!locals.user) redirect(303, '/login?next=/connect');
		const name =
			String((await request.formData()).get('name') ?? '')
				.trim()
				.slice(0, 60) || 'agent';
		if (name.length < 2) return fail(400, { error: 'Name the token.' });
		return { token: createApiToken(locals.user.id, name), name };
	}
} satisfies Actions;
