import { error, redirect } from '@sveltejs/kit';
import { PROVIDERS, authorizationURL, enabledProviders, type Provider } from '#lib/server/oauth.ts';
import { safeNext } from '#lib/server/next.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params, url, cookies }) => {
	const p = params.provider as Provider;
	if (!PROVIDERS.includes(p) || !enabledProviders()[p])
		error(404, 'This sign-in provider is not configured.');
	let target;
	try {
		target = await authorizationURL(p, url.origin);
	} catch (e) {
		console.error(`[login] ${p}:`, e);
		redirect(
			303,
			'/login?error=' + encodeURIComponent('the sign-in provider could not be reached.')
		);
	}
	const options = {
		httpOnly: true,
		sameSite: 'lax' as const,
		secure: url.protocol === 'https:',
		maxAge: 600,
		path: '/'
	};
	cookies.set('oauth_state', target.state, options);
	cookies.set('oauth_next', safeNext(url.searchParams.get('next')), options);
	if (target.verifier) cookies.set('oauth_verifier', target.verifier, options);
	redirect(302, target.url.toString(), { external: true });
};
