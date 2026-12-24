import { redirect } from '@sveltejs/kit';
import { SESSION_COOKIE, clearSessionCookie, invalidateSession } from '#lib/server/auth.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = ({ cookies }) => {
	const token = cookies.get(SESSION_COOKIE);
	if (token) invalidateSession(token);
	clearSessionCookie(cookies);
	redirect(303, '/login');
};
