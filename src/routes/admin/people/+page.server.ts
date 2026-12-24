import { fail } from '@sveltejs/kit';
import { createInvite, openInvites, revokeInvite } from '#lib/server/auth.ts';
import { ActionError, listUsers, setBanned, setRole } from '#lib/server/entries.ts';
import { formatDate } from '#lib/entry.ts';
import type { User } from '#lib/server/db/schema.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => ({
	me: locals.user!.id,
	users: listUsers().map((u) => ({
		id: u.id,
		handle: u.handle,
		name: u.name,
		email: u.email,
		provider: u.provider,
		role: u.role,
		banned: !!u.bannedAt,
		joined: formatDate(u.createdAt)
	})),
	invites: openInvites().map((i) => ({
		id: i.id,
		role: i.role,
		note: i.note,
		expires: formatDate(i.expiresAt)
	}))
});

const ROLES = ['member', 'reviewer', 'admin'] as const;
const roleOf = (v: FormDataEntryValue | null): User['role'] =>
	(ROLES as readonly string[]).includes(String(v)) ? (String(v) as User['role']) : 'member';

const guard = <T>(fn: () => T) => {
	try {
		return fn();
	} catch (e) {
		if (e instanceof ActionError) return fail(e.status, { error: e.message });
		throw e;
	}
};

export const actions = {
	role: async ({ request, locals }) => {
		const f = await request.formData();
		const handle = String(f.get('handle'));
		return guard(() => {
			setRole(locals.user!, handle, roleOf(f.get('role')));
			return {
				done: `@${handle} is now ${f.get('role') === 'admin' ? 'an' : 'a'} ${roleOf(f.get('role'))}.`
			};
		});
	},
	ban: async ({ request, locals }) => {
		const f = await request.formData();
		const handle = String(f.get('handle'));
		const banned = f.get('banned') === '1';
		return guard(() => {
			setBanned(locals.user!, handle, banned);
			return {
				done: banned
					? `@${handle} is suspended; their revisions in review were withdrawn.`
					: `@${handle} can sign in again.`
			};
		});
	},
	invite: async ({ request, locals, url }) => {
		const f = await request.formData();
		const days = Math.min(30, Math.max(1, Number(f.get('days')) || 7));
		const token = createInvite(locals.user!, {
			role: roleOf(f.get('role')),
			note: String(f.get('note') ?? '')
				.trim()
				.slice(0, 80),
			days
		});
		return { link: `${url.origin}/join/${token}`, linkKind: 'invite' as const, days };
	},
	revoke: async ({ request }) => {
		revokeInvite(Number((await request.formData()).get('id')));
		return { done: 'Invitation revoked.' };
	},
	reset: async ({ request, locals, url }) => {
		const id = Number((await request.formData()).get('id'));
		const target = listUsers().find((u) => u.id === id);
		if (!target || target.provider !== 'local')
			return fail(400, { error: 'Only email accounts have a password to reset.' });
		const token = createInvite(locals.user!, {
			role: target.role,
			note: `reset @${target.handle}`,
			days: 2,
			resetUserId: target.id
		});
		return {
			link: `${url.origin}/reset/${token}`,
			linkKind: 'reset' as const,
			days: 2,
			handle: target.handle
		};
	}
} satisfies Actions;
