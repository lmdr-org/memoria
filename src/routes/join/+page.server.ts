import { error, redirect } from '@sveltejs/kit';
import { getSettings } from '#lib/server/settings.ts';
import { signup } from '#lib/server/signup.ts';
import { enabledProviders } from '#lib/server/oauth.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	if (locals.user) redirect(303, '/');
	const s = getSettings();
	if (s.join !== 'open')
		error(403, 'This instance is invite-only. Ask an admin for an invitation link.');
	return { localAccounts: s.localAccounts, providers: enabledProviders() };
};

export const actions = {
	default: (event) => {
		const s = getSettings();
		if (s.join !== 'open' || !s.localAccounts)
			error(403, 'Sign-up with email is not open on this instance.');
		return signup(event, null);
	}
} satisfies Actions;
