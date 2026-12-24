import { fail, redirect } from '@sveltejs/kit';
import { ActionError, openReports, resolveReport, reviewQueue } from '#lib/server/entries.ts';
import { isAdmin } from '#lib/server/auth.ts';
import { formatDate } from '#lib/entry.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	const viewer = locals.user;
	const queue = reviewQueue(viewer).map((q) => ({ ...q, createdAt: formatDate(q.createdAt) }));
	return {
		signedIn: !!viewer,
		mine: queue.filter((q) => q.viewerCanApprove && !q.reviewedByViewer),
		others: queue.filter((q) => !(q.viewerCanApprove && !q.reviewedByViewer)),
		reports: isAdmin(viewer)
			? openReports().map((r) => ({
					id: r.id,
					slug: r.slug,
					reason: r.reason,
					reporter: r.reporter.handle,
					date: formatDate(r.createdAt)
				}))
			: null
	};
};

export const actions = {
	resolve: async ({ request, locals }) => {
		if (!locals.user) redirect(303, '/login?next=/review');
		const form = await request.formData();
		const resolution = form.get('resolution') === 'upheld' ? 'upheld' : 'dismissed';
		try {
			resolveReport(locals.user, Number(form.get('id')), resolution);
			return {
				done:
					resolution === 'dismissed'
						? 'Report dismissed. Without other open reports, agents get the entry again.'
						: 'Report upheld. The entry stays away from agents until an edit is reviewed.'
			};
		} catch (e) {
			if (e instanceof ActionError) return fail(e.status, { error: e.message });
			throw e;
		}
	}
} satisfies Actions;
