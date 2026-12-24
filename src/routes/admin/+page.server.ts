import { fail } from '@sveltejs/kit';
import { getSettings, saveSettings } from '#lib/server/settings.ts';
import { enabledProviders } from '#lib/server/oauth.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	const s = getSettings();
	return {
		settings: {
			name: s.name,
			description: s.description,
			visibility: s.visibility,
			join: s.join,
			localAccounts: s.localAccounts,
			recipePublishing: s.recipePublishing,
			recipeQuorum: s.recipeQuorum,
			standardQuorum: s.standardQuorum,
			reviewerAfter: s.reviewerAfter,
			maxPending: s.maxPending,
			selfReview: s.selfReview
		},
		providers: enabledProviders()
	};
};

const int = (v: FormDataEntryValue | null, min: number, max: number, fallback: number) => {
	const n = Number(v);
	return Number.isInteger(n) ? Math.min(max, Math.max(min, n)) : fallback;
};

export const actions = {
	default: async ({ request, locals }) => {
		const form = await request.formData();
		const s = getSettings();
		const name = String(form.get('name') ?? '')
			.trim()
			.slice(0, 40);
		if (name.length < 2) return fail(400, { error: 'Name the instance.' });
		const localAccounts = form.get('localAccounts') === 'on';
		const p = enabledProviders();
		if (!localAccounts && !p.oidc && !p.github && !p.gitlab) {
			return fail(400, {
				error:
					'Keep email sign-in on until another way to sign in is configured, or nobody can get in.'
			});
		}
		if (!localAccounts && locals.user!.provider === 'local') {
			return fail(400, {
				error:
					'You signed in with email. Sign in through a provider as an admin before turning email sign-in off.'
			});
		}
		saveSettings({
			name,
			description: String(form.get('description') ?? '')
				.trim()
				.slice(0, 200),
			visibility: form.get('visibility') === 'public' ? 'public' : 'members',
			join: form.get('join') === 'open' ? 'open' : 'invite',
			localAccounts,
			recipePublishing: form.get('recipePublishing') === 'review' ? 'review' : 'immediate',
			recipeQuorum: int(form.get('recipeQuorum'), 1, 5, s.recipeQuorum),
			standardQuorum: int(form.get('standardQuorum'), 1, 5, s.standardQuorum),
			reviewerAfter: int(form.get('reviewerAfter'), 0, 100, s.reviewerAfter),
			maxPending: int(form.get('maxPending'), 1, 100, s.maxPending),
			selfReview: form.get('selfReview') === 'on'
		});
		return { saved: true };
	}
} satisfies Actions;
