import { error } from '@sveltejs/kit';
import { getProfile } from '#lib/server/entries.ts';
import { formatDate } from '#lib/entry.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params, locals }) => {
	const p = getProfile(params.handle);
	if (!p) error(404, 'No account with this handle.');
	return {
		self: locals.user?.id === p.user.id,
		viewerAdmin: locals.user?.role === 'admin',
		user: {
			handle: p.user.handle,
			name: p.user.name,
			role: p.user.role,
			provider: p.user.provider,
			since: p.user.providerCreatedAt ? formatDate(p.user.providerCreatedAt) : null,
			joined: formatDate(p.user.createdAt),
			banned: !!p.user.bannedAt
		},
		owns: p.owns,
		accepted: p.accepted,
		authored: p.authored.map((a) => ({ ...a, createdAt: formatDate(a.createdAt) })),
		reviewed: p.reviewed.map((r) => ({ ...r, createdAt: formatDate(r.createdAt) }))
	};
};
