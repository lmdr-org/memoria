import { error, redirect } from '@sveltejs/kit';
import { INVITE_COOKIE, findInvite } from '#lib/server/auth.ts';
import { getSettings } from '#lib/server/settings.ts';
import { signup } from '#lib/server/signup.ts';
import { enabledProviders } from '#lib/server/oauth.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params, locals, cookies, url }) => {
	if (locals.user) redirect(303, '/');
	const inv = findInvite(params.token);
	if (!inv || inv.resetUserId)
		error(410, 'This invitation has expired or was already used. Ask an admin for a new one.');
	// Signing in with a provider from this browser uses the invitation.
	cookies.set(INVITE_COOKIE, params.token, {
		httpOnly: true,
		sameSite: 'lax',
		secure: url.protocol === 'https:',
		maxAge: 3600,
		path: '/'
	});
	return {
		role: inv.role,
		localAccounts: getSettings().localAccounts,
		providers: enabledProviders()
	};
};

export const actions = {
	default: (event) => {
		if (!getSettings().localAccounts) error(403, 'Email accounts are turned off on this instance.');
		return signup(event, event.params.token);
	}
} satisfies Actions;
