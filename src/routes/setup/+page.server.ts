import { fail, redirect } from '@sveltejs/kit';
import {
	AuthError,
	createLocalUser,
	humanCount,
	normalizeEmail,
	passwordProblem,
	startSession
} from '#lib/server/auth.ts';
import { emailProblem, handleProblem } from '#lib/server/handle.ts';
import { getSettings, saveSettings } from '#lib/server/settings.ts';
import { loadStarters } from '#lib/server/seed/index.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	if (getSettings().setupDone) redirect(303, '/');
	return {};
};

const pick = <T extends string>(
	value: FormDataEntryValue | null,
	allowed: readonly T[],
	fallback: T
) => ((allowed as readonly string[]).includes(String(value)) ? (String(value) as T) : fallback);

export const actions = {
	default: async ({ request, cookies, url }) => {
		if (getSettings().setupDone || humanCount() > 0) redirect(303, '/');
		const form = await request.formData();
		const values = {
			name: String(form.get('name') ?? '')
				.trim()
				.slice(0, 40),
			description: String(form.get('description') ?? '')
				.trim()
				.slice(0, 200),
			adminName: String(form.get('adminName') ?? '')
				.trim()
				.slice(0, 80),
			handle: String(form.get('handle') ?? '')
				.trim()
				.toLowerCase(),
			email: normalizeEmail(String(form.get('email') ?? '')),
			visibility: pick(form.get('visibility'), ['members', 'public'] as const, 'members'),
			join: pick(form.get('join'), ['invite', 'open'] as const, 'invite'),
			recipePublishing: pick(
				form.get('recipePublishing'),
				['immediate', 'review'] as const,
				'immediate'
			),
			standardQuorum: Math.min(5, Math.max(1, Number(form.get('standardQuorum')) || 1)),
			recipeQuorum: Math.min(5, Math.max(1, Number(form.get('recipeQuorum')) || 1)),
			starters: form.get('starters') === 'on'
		};
		const password = String(form.get('password') ?? '');

		const issues: Record<string, string> = {};
		if (values.name.length < 2) issues.name = 'Name the instance, e.g. your organisation’s name.';
		const h = handleProblem(values.handle);
		if (h) issues.handle = h;
		const e = emailProblem(values.email);
		if (e) issues.email = e;
		const p = passwordProblem(password);
		if (p) issues.password = p;
		if (Object.keys(issues).length) return fail(400, { values, issues });

		let admin;
		try {
			admin = await createLocalUser({
				handle: values.handle,
				email: values.email,
				name: values.adminName || null,
				password,
				role: 'admin'
			});
		} catch (err) {
			if (err instanceof AuthError) return fail(409, { values, issues: { form: err.message } });
			throw err;
		}
		saveSettings({
			setupDone: true,
			name: values.name,
			description: values.description || getSettings().description,
			visibility: values.visibility,
			join: values.join,
			recipePublishing: values.recipePublishing,
			standardQuorum: values.standardQuorum,
			recipeQuorum: values.recipeQuorum
		});
		if (values.starters) loadStarters();
		startSession(cookies, url, admin.id);
		redirect(303, '/');
	}
} satisfies Actions;
