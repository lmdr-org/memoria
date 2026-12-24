import { error, fail, redirect } from '@sveltejs/kit';
import {
	ActionError,
	approversLabel,
	mayReviewOwn,
	canApprove,
	contentOf,
	ownersOf,
	getRevision,
	quorumFor,
	reject,
	revert,
	reviewRevision,
	stateOf,
	withdraw
} from '#lib/server/entries.ts';
import { isAdmin } from '#lib/server/auth.ts';
import { getSettings } from '#lib/server/settings.ts';
import { diffContent } from '#lib/server/diff.ts';
import { approvalClause, formatDate, reviewedByReviewers } from '#lib/entry.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params, locals, url }) => {
	const id = Number(params.id);
	const found = Number.isInteger(id) ? getRevision(id) : null;
	if (!found) error(404, 'No revision with this number.');
	const { revision: r, entry: e, space, author, base, reviews, stale } = found;
	const viewer = locals.user;

	const objections = reviews.filter((v) => v.verdict === 'object').length;
	const isAuthor = viewer?.id === r.authorId;
	const awaiting = r.status === 'pending' || (r.status === 'current' && !r.reviewedAt);
	const mayApprove = !!viewer && canApprove(viewer, e);

	let whyNot: string | null = null;
	if (!awaiting)
		whyNot = r.reviewedAt
			? 'This revision is reviewed.'
			: 'This revision is no longer waiting for review.';
	else if (stale) whyNot = 'Another revision became current since this one was proposed.';
	else if (!viewer) whyNot = `Sign in as one of the ${approversLabel(e)} to decide.`;
	else if (!mayApprove) whyNot = `Only ${approversLabel(e)} decide on this ${e.kind}.`;
	else if (isAuthor && !mayReviewOwn(viewer.id, e))
		whyNot = 'You wrote this revision; others decide on it.';

	return {
		filed: url.searchParams.get('filed'),
		quorum: quorumFor(e.kind),
		approversLabel: approversLabel(e),
		approval: approvalClause(e.kind, space.name, ownersOf(space.id).length, quorumFor(e.kind)),
		state: stateOf(e, r, objections),
		stale,
		live: r.status === 'current' && !r.reviewedAt,
		slug: e.slug,
		kind: e.kind,
		space: { slug: space.slug, name: space.name },
		isNewEntry: !base,
		revision: {
			id: r.id,
			number: r.number,
			title: r.title,
			message: r.message,
			status: r.status,
			hash: r.hash,
			tokens: r.tokens,
			date: formatDate(r.createdAt),
			lint: r.lint
		},
		base: base ? { number: base.number } : null,
		author: {
			handle: author.handle,
			role: author.role,
			provider: author.provider,
			since: found.authorSince ? formatDate(found.authorSince) : null,
			accepted: found.authorAccepted
		},
		diff: diffContent(e.kind, base ? contentOf(base) : null, contentOf(r)),
		reviews: reviews.map((v) => ({
			id: v.id,
			verdict: v.verdict,
			comment: v.comment,
			date: formatDate(v.createdAt),
			reviewer: v.reviewer.handle
		})),
		approvals: reviews.filter((v) => v.verdict === 'approve').length,
		objections,
		canReview: !whyNot,
		/** The author decides on their own text, because the instance allows it or nobody else can. */
		ownWork: !whyNot && isAuthor ? (getSettings().selfReview ? 'allowed' : 'alone') : null,
		canRevert: mayApprove && !isAuthor && r.status === 'current' && !r.reviewedAt,
		canReject:
			!!viewer &&
			r.status === 'pending' &&
			!isAuthor &&
			(isAdmin(viewer) || (mayApprove && !reviewedByReviewers(e.kind))),
		whyNot,
		isAuthor: isAuthor && r.status === 'pending',
		mine: viewer ? (reviews.find((v) => v.reviewer.id === viewer.id) ?? null) : null
	};
};

const guard = <T>(fn: () => T) => {
	try {
		return fn();
	} catch (e) {
		if (e instanceof ActionError) return fail(e.status, { error: e.message });
		throw e;
	}
};

export const actions = {
	review: async ({ request, locals, params }) => {
		if (!locals.user) redirect(303, `/login?next=/r/${params.id}`);
		const form = await request.formData();
		const verdict = form.get('verdict');
		const comment = String(form.get('comment') ?? '');
		if (verdict !== 'approve' && verdict !== 'object')
			return fail(400, { error: 'Choose approve or object.' });
		return guard(() => {
			const r = reviewRevision(locals.user!, Number(params.id), verdict, comment);
			const done =
				r.outcome === 'published'
					? 'Approved. That was the last approval needed: it is published, and agents now get it.'
					: r.outcome === 'reviewed'
						? 'Approved. It is now reviewed, and agents get it.'
						: verdict === 'approve'
							? `Approved: ${r.approvals} of ${r.quorum}.`
							: 'Objection recorded. Nothing changes until it is withdrawn or the author files a new revision.';
			return { done };
		});
	},
	revert: async ({ request, locals, params }) => {
		if (!locals.user) redirect(303, `/login?next=/r/${params.id}`);
		const reason = String((await request.formData()).get('reason') ?? '');
		return guard(() => {
			revert(locals.user!, Number(params.id), reason);
			return { done: 'Reverted: the previous revision is current again.' };
		});
	},
	withdraw: ({ locals, params }) => {
		if (!locals.user) redirect(303, `/login?next=/r/${params.id}`);
		return guard(() => {
			withdraw(locals.user!, Number(params.id));
			return { done: 'Withdrawn.' };
		});
	},
	reject: async ({ request, locals, params }) => {
		if (!locals.user) redirect(303, `/login?next=/r/${params.id}`);
		const reason = String((await request.formData()).get('reason') ?? '');
		return guard(() => {
			reject(locals.user!, Number(params.id), reason);
			return { done: 'Rejected.' };
		});
	}
} satisfies Actions;
