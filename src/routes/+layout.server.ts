import { reviewQueue } from '#lib/server/entries.ts';
import { getSettings } from '#lib/server/settings.ts';
import { isAdmin } from '#lib/server/auth.ts';
import { LOCAL, localConfig } from '#lib/server/local/mode.ts';
import { DEMO } from '#lib/server/demo/mode.ts';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals }) => {
	const u = locals.user;
	const s = getSettings();
	const queue = s.setupDone && (s.visibility === 'public' || u) ? reviewQueue(u) : [];
	return {
		user: u ? { id: u.id, handle: u.handle, role: u.role, admin: isAdmin(u) } : null,
		instance: { name: s.name, description: s.description, visibility: s.visibility },
		// Local mode: one project's files, reviewed in git. The folder, as the repository names it.
		local: LOCAL ? { dir: localConfig().dir } : null,
		// The demonstration: an invented organisation that nobody can change.
		demo: DEMO,
		// What the viewer could act on, else everything waiting.
		inReview: u
			? queue.filter((q) => q.viewerCanApprove && !q.reviewedByViewer).length
			: queue.length
	};
};
