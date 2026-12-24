import { redirect } from '@sveltejs/kit';
import type { Handle, ServerInit } from '@sveltejs/kit/hooks';
import { building } from '$app/env';
import { runMigrations } from '#lib/server/db/index.ts';
import { ensureDefaultSpace, rebuildIndexes } from '#lib/server/entries.ts';
import { getSettings } from '#lib/server/settings.ts';
import { LOCAL } from '#lib/server/local/mode.ts';
import { DEMO, demoRefusal } from '#lib/server/demo/mode.ts';
import { seedDemo } from '#lib/server/demo/index.ts';
import { MACHINE } from '#lib/server/machine-paths.ts';
import { localUser, syncFromDisk } from '#lib/server/local/sync.ts';
import {
	SESSION_COOKIE,
	bearer,
	clearSessionCookie,
	setSessionCookie,
	userForApiToken,
	validateSession
} from '#lib/server/auth.ts';

export const init: ServerInit = () => {
	if (building) return;
	runMigrations();
	ensureDefaultSpace();
	if (LOCAL) syncFromDisk({ force: true });
	if (DEMO) seedDemo();
	rebuildIndexes();
};

/** Pages a local instance has no use for: accounts, admin, the review queue. */
const NOT_LOCAL = /^\/(login|logout|join|reset|setup|admin|settings|review|changes|u)(\/|$)/;

/** Reachable without an account on a members-only instance. */
const OPEN =
	/^\/(login|join|reset|setup|logout)(\/|$)|^\/(robots\.txt|favicon\.svg|healthz)$|^\/_app\//;

export const handle: Handle = async ({ event, resolve }) => {
	if (LOCAL) {
		// Whoever reaches a local instance is its developer; the files may have changed.
		syncFromDisk();
		event.locals.user = localUser();
		if (NOT_LOCAL.test(event.url.pathname)) redirect(303, '/');
		return withHeaders(await resolve(event));
	}
	event.locals.user = null;
	if (DEMO) return demoRefusal(event) ?? withHeaders(await resolve(event));
	const token = event.cookies.get(SESSION_COOKIE);
	if (token) {
		const s = validateSession(token);
		if (s) {
			event.locals.user = s.user;
			setSessionCookie(event.cookies, event.url, token, s.expiresAt);
		} else {
			clearSessionCookie(event.cookies);
		}
	}
	const path = event.url.pathname;
	const machine = MACHINE.test(path);
	if (!event.locals.user && machine) {
		const key = bearer(event.request);
		if (key) event.locals.user = userForApiToken(key);
	}

	const settings = getSettings();
	if (!settings.setupDone && !/^\/setup(\/|$)|^\/_app\/|^\/healthz$/.test(path)) {
		if (machine) return new Response('This instance is not set up yet.\n', { status: 503 });
		redirect(303, '/setup');
	}

	if (settings.visibility === 'members' && !event.locals.user && !OPEN.test(path)) {
		if (machine) {
			return new Response(
				`${settings.name} is members-only. Send an API token as "Authorization: Bearer <token>"; members create one under Settings.\n`,
				{
					status: 401,
					headers: {
						'www-authenticate': 'Bearer realm="memoria"',
						'content-type': 'text/plain; charset=utf-8'
					}
				}
			);
		}
		redirect(303, `/login?next=${encodeURIComponent(path + event.url.search)}`);
	}

	return withHeaders(await resolve(event));
};

function withHeaders(response: Response) {
	response.headers.set('x-content-type-options', 'nosniff');
	response.headers.set('referrer-policy', 'strict-origin-when-cross-origin');
	response.headers.set('permissions-policy', 'camera=(), microphone=(), geolocation=()');
	return response;
}
