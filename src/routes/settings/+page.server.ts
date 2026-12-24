import { fail, redirect } from '@sveltejs/kit';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '#lib/server/db/index.ts';
import { apiToken, user } from '#lib/server/db/schema.ts';
import { createApiToken, hashPassword, passwordProblem, verifyPassword } from '#lib/server/auth.ts';
import { formatDate } from '#lib/entry.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	if (!locals.user) redirect(303, '/login?next=/settings');
	const tokens = db
		.select({
			id: apiToken.id,
			name: apiToken.name,
			createdAt: apiToken.createdAt,
			lastUsedAt: apiToken.lastUsedAt
		})
		.from(apiToken)
		.where(eq(apiToken.userId, locals.user.id))
		.orderBy(desc(apiToken.createdAt))
		.all();
	return {
		handle: locals.user.handle,
		local: locals.user.provider === 'local',
		tokens: tokens.map((t) => ({
			id: t.id,
			name: t.name,
			created: formatDate(t.createdAt),
			used: t.lastUsedAt ? formatDate(t.lastUsedAt) : null
		}))
	};
};

export const actions = {
	create: async ({ request, locals }) => {
		if (!locals.user) redirect(303, '/login?next=/settings');
		const name = String((await request.formData()).get('name') ?? '')
			.trim()
			.slice(0, 60);
		if (name.length < 2)
			return fail(400, {
				error: 'Name the token after where it will live, e.g. “laptop Claude Code”.'
			});
		const count = db
			.select({ id: apiToken.id })
			.from(apiToken)
			.where(eq(apiToken.userId, locals.user.id))
			.all().length;
		if (count >= 10) return fail(400, { error: 'Ten tokens at most. Revoke one first.' });
		return { token: createApiToken(locals.user.id, name), name };
	},
	revoke: async ({ request, locals }) => {
		if (!locals.user) redirect(303, '/login?next=/settings');
		const id = Number((await request.formData()).get('id'));
		db.delete(apiToken)
			.where(and(eq(apiToken.id, id), eq(apiToken.userId, locals.user.id)))
			.run();
		return { done: 'Token revoked.' };
	},
	password: async ({ request, locals }) => {
		if (!locals.user || locals.user.provider !== 'local')
			return fail(400, { error: 'Only email accounts have a password here.' });
		const f = await request.formData();
		const current = String(f.get('current') ?? '');
		const next = String(f.get('next') ?? '');
		if (!(await verifyPassword(locals.user.passwordHash, current)))
			return fail(400, { error: 'The current password is not right.' });
		const problem = passwordProblem(next);
		if (problem) return fail(400, { error: problem });
		db.update(user)
			.set({ passwordHash: await hashPassword(next) })
			.where(eq(user.id, locals.user.id))
			.run();
		return { done: 'Password changed.' };
	}
} satisfies Actions;
