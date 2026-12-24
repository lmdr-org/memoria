import { fail, redirect, type RequestEvent } from '@sveltejs/kit';
import {
	AuthError,
	createLocalUser,
	normalizeEmail,
	passwordProblem,
	startSession
} from './auth.ts';
import { emailProblem, handleProblem } from './handle.ts';

/** Creates a local account from the sign-up form, then signs it in. */
export async function signup(event: RequestEvent, inviteToken: string | null) {
	const form = await event.request.formData();
	const values = {
		handle: String(form.get('handle') ?? '')
			.trim()
			.toLowerCase(),
		email: normalizeEmail(String(form.get('email') ?? '')),
		name: String(form.get('name') ?? '')
			.trim()
			.slice(0, 80)
	};
	const password = String(form.get('password') ?? '');
	const issues: Record<string, string> = {};
	const h = handleProblem(values.handle);
	if (h) issues.handle = h;
	const e = emailProblem(values.email);
	if (e) issues.email = e;
	const p = passwordProblem(password);
	if (p) issues.password = p;
	if (Object.keys(issues).length) return fail(400, { values, issues });

	let user;
	try {
		user = await createLocalUser({ ...values, password, inviteToken });
	} catch (err) {
		if (err instanceof AuthError) return fail(409, { values, issues: { form: err.message } });
		throw err;
	}
	startSession(event.cookies, event.url, user.id);
	redirect(303, '/');
}
