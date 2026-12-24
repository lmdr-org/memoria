import { error, fail, redirect } from '@sveltejs/kit';
import {
	AuthError,
	findInvite,
	passwordProblem,
	resetPassword,
	startSession
} from '#lib/server/auth.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params }) => {
	const inv = findInvite(params.token);
	if (!inv || !inv.resetUserId)
		error(410, 'This link has expired or was already used. Ask an admin for a new one.');
	return {};
};

export const actions = {
	default: async ({ request, params, cookies, url }) => {
		const password = String((await request.formData()).get('password') ?? '');
		const problem = passwordProblem(password);
		if (problem) return fail(400, { error: problem });
		try {
			const user = await resetPassword(params.token, password);
			startSession(cookies, url, user.id);
		} catch (e) {
			if (e instanceof AuthError) return fail(410, { error: e.message });
			throw e;
		}
		redirect(303, '/');
	}
} satisfies Actions;
