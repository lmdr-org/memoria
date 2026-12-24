import { error, redirect } from '@sveltejs/kit';
import { AuthError, INVITE_COOKIE, startSession, upsertUser } from '#lib/server/auth.ts';
import { PROVIDERS, completeSignIn, enabledProviders, type Provider } from '#lib/server/oauth.ts';
import { safeNext } from '#lib/server/next.ts';
import type { RequestHandler } from './$types';

const back = (why: string) => redirect(303, '/login?error=' + encodeURIComponent(why));

export const GET: RequestHandler = async ({ params, url, cookies }) => {
	const p = params.provider as Provider;
	if (!PROVIDERS.includes(p) || !enabledProviders()[p])
		error(404, 'This sign-in provider is not configured.');

	const code = url.searchParams.get('code');
	const state = url.searchParams.get('state');
	const expected = cookies.get('oauth_state');
	const verifier = cookies.get('oauth_verifier') ?? null;
	const next = safeNext(cookies.get('oauth_next'));
	for (const c of ['oauth_state', 'oauth_next', 'oauth_verifier']) cookies.delete(c, { path: '/' });

	if (!code || !state || !expected || state !== expected)
		back('the request expired or was tampered with.');

	let profile;
	try {
		profile = await completeSignIn(p, url.origin, code!, verifier);
	} catch (e) {
		console.error(`[login] ${p}:`, e);
		back('the provider did not confirm your identity.');
	}

	let user;
	try {
		user = upsertUser(profile!, cookies.get(INVITE_COOKIE));
	} catch (e) {
		if (e instanceof AuthError) back(e.message);
		throw e;
	}
	cookies.delete(INVITE_COOKIE, { path: '/' });
	startSession(cookies, url, user!.id);
	redirect(303, next);
};
