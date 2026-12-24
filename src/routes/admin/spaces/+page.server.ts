import { fail } from '@sveltejs/kit';
import {
	ActionError,
	deleteSpace,
	ensureSyncUser,
	getSpace,
	listSpaces,
	saveSpace,
	syncUserOf
} from '#lib/server/entries.ts';
import { apiTokensOf, createApiToken, revokeApiTokensOf } from '#lib/server/auth.ts';
import { formatDate } from '#lib/entry.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => ({
	spaces: listSpaces().map((s) => ({
		id: s.id,
		slug: s.slug,
		name: s.name,
		description: s.description,
		entries: s.entries,
		owners: s.owners.map((o) => o.handle),
		// The account its repository's CI syncs as, and whether it has a token.
		sync: (() => {
			const u = syncUserOf(s.id);
			if (!u) return null;
			const tokens = apiTokensOf(u.id);
			const used = tokens.map((t) => t.lastUsedAt).filter(Boolean) as Date[];
			return {
				handle: u.handle,
				tokens: tokens.length,
				lastUsed: used.length ? formatDate(new Date(Math.max(...used.map((d) => +d)))) : null
			};
		})()
	}))
});

const guard = <T>(fn: () => T) => {
	try {
		return fn();
	} catch (e) {
		if (e instanceof ActionError) return fail(e.status, { error: e.message });
		throw e;
	}
};

export const actions = {
	save: async ({ request, locals }) => {
		const f = await request.formData();
		const id = Number(f.get('id')) || undefined;
		return guard(() => {
			const s = saveSpace(locals.user!, {
				id,
				slug: String(f.get('slug') ?? ''),
				name: String(f.get('name') ?? ''),
				description: String(f.get('description') ?? ''),
				owners: String(f.get('owners') ?? '').split(/[,\s]+/)
			});
			return { done: `${s.name} saved.` };
		});
	},
	syncToken: async ({ request }) => {
		const sp = getSpace(String((await request.formData()).get('space') ?? ''));
		if (!sp) return fail(404, { error: 'No such space.' });
		const u = ensureSyncUser(sp);
		return { sync: { space: sp.slug, token: createApiToken(u.id, 'CI sync') } };
	},
	revokeSync: async ({ request }) => {
		const sp = getSpace(String((await request.formData()).get('space') ?? ''));
		const u = sp ? syncUserOf(sp.id) : null;
		if (!sp || !u) return fail(404, { error: 'This space has no sync token.' });
		revokeApiTokensOf(u.id);
		return { done: `${sp.name}’s sync tokens are revoked. Its CI can no longer sync it.` };
	},
	delete: async ({ request, locals }) => {
		const id = Number((await request.formData()).get('id'));
		return guard(() => {
			deleteSpace(locals.user!, id);
			return { done: 'Space deleted.' };
		});
	}
} satisfies Actions;
