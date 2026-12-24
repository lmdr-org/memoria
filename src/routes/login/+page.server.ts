import { fail, redirect } from '@sveltejs/kit';
import { dev } from '$app/env';
import { DEV_LOGIN } from '$app/env/private';
import {
	AuthError,
	clearFailures,
	localLogin,
	recordFailure,
	startSession,
	throttled,
	upsertUser
} from '#lib/server/auth.ts';
import { enabledProviders } from '#lib/server/oauth.ts';
import { getSettings } from '#lib/server/settings.ts';
import { safeNext } from '#lib/server/next.ts';
import type { Actions, PageServerLoad } from './$types';

const devLogin = dev && DEV_LOGIN;

export const load: PageServerLoad = ({ locals, url }) => {
	const next = safeNext(url.searchParams.get('next'));
	if (locals.user) redirect(303, next);
	const s = getSettings();
	return {
		next,
		providers: enabledProviders(),
		localAccounts: s.localAccounts,
		join: s.join,
		devLogin,
		failed: url.searchParams.get('error')
	};
};

export const actions = {
	local: async ({ request, cookies, url, getClientAddress }) => {
		if (!getSettings().localAccounts)
			return fail(404, { localError: 'Email sign-in is turned off on this instance.', login: '' });
		const form = await request.formData();
		const login = String(form.get('login') ?? '').trim();
		const password = String(form.get('password') ?? '');
		const keys = [`ip:${getClientAddress()}`, `login:${login.toLowerCase()}`];
		if (keys.some(throttled)) {
			return fail(429, {
				localError: 'Too many attempts. Wait fifteen minutes, or ask an admin for a reset link.',
				login
			});
		}
		try {
			const user = await localLogin(login, password);
			if (!user) {
				keys.forEach(recordFailure);
				return fail(400, { localError: 'That email or handle and password do not match.', login });
			}
			keys.forEach(clearFailures);
			startSession(cookies, url, user.id);
		} catch (e) {
			if (e instanceof AuthError) return fail(403, { localError: e.message, login });
			throw e;
		}
		redirect(303, safeNext(url.searchParams.get('next')));
	},
	dev: async ({ request, cookies, url }) => {
		if (!devLogin) return fail(404, { devError: 'Development sign-in is off.', handle: '' });
		const handle = String((await request.formData()).get('handle') ?? '')
			.trim()
			.toLowerCase();
		if (!/^[a-z0-9][a-z0-9-]{1,30}$/.test(handle)) {
			return fail(400, {
				devError: 'A handle is 2 to 31 lowercase letters, digits or dashes.',
				handle
			});
		}
		try {
			const user = upsertUser({
				provider: 'dev',
				providerUserId: handle,
				handle,
				name: null,
				email: null,
				createdAt: null
			});
			startSession(cookies, url, user.id);
		} catch (e) {
			if (e instanceof AuthError) return fail(403, { devError: e.message, handle });
			throw e;
		}
		redirect(303, safeNext(url.searchParams.get('next')));
	}
} satisfies Actions;
