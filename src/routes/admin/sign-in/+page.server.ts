import { fail } from '@sveltejs/kit';
import { getSettings, providerConfig, saveSettings } from '#lib/server/settings.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url }) => {
	const c = providerConfig();
	// Secrets never travel back to the browser: only whether one is set.
	return {
		origin: url.origin,
		oidc: {
			issuer: c.oidc.issuer,
			clientId: c.oidc.clientId,
			label: c.oidc.label,
			hasSecret: !!c.oidc.clientSecret,
			enabled: c.oidc.enabled,
			locked: c.locked.oidc
		},
		github: {
			clientId: c.github.clientId,
			hasSecret: !!c.github.clientSecret,
			enabled: c.github.enabled,
			locked: c.locked.github
		},
		gitlab: {
			url: c.gitlab.url,
			clientId: c.gitlab.clientId,
			hasSecret: !!c.gitlab.clientSecret,
			enabled: c.gitlab.enabled,
			locked: c.locked.gitlab
		}
	};
};

const str = (f: FormData, k: string) => String(f.get(k) ?? '').trim();

export const actions = {
	oidc: async ({ request }) => {
		const f = await request.formData();
		const issuer = str(f, 'issuer').replace(/\/+$/, '');
		if (issuer && !/^https:\/\/|^http:\/\/localhost/.test(issuer))
			return fail(400, { error: 'The issuer must be an https:// URL.' });
		if (issuer) {
			try {
				const res = await fetch(`${issuer}/.well-known/openid-configuration`);
				if (!res.ok)
					return fail(400, {
						error: `The issuer answered ${res.status} for its discovery document. Check the URL.`
					});
			} catch {
				return fail(400, { error: 'The issuer could not be reached from this server.' });
			}
		}
		const p = getSettings().providers;
		saveSettings({
			providers: {
				...p,
				oidc: {
					issuer,
					clientId: str(f, 'clientId'),
					clientSecret: str(f, 'clientSecret') || p.oidc.clientSecret,
					label: str(f, 'label') || 'Single sign-on'
				}
			}
		});
		return {
			done: issuer
				? 'Single sign-on saved. Try it from a private window before relying on it.'
				: 'Single sign-on turned off.'
		};
	},
	github: async ({ request }) => {
		const f = await request.formData();
		const p = getSettings().providers;
		saveSettings({
			providers: {
				...p,
				github: {
					clientId: str(f, 'clientId'),
					clientSecret: str(f, 'clientSecret') || p.github.clientSecret
				}
			}
		});
		return { done: 'GitHub saved.' };
	},
	gitlab: async ({ request }) => {
		const f = await request.formData();
		const p = getSettings().providers;
		const url = (str(f, 'url') || 'https://gitlab.com').replace(/\/+$/, '');
		saveSettings({
			providers: {
				...p,
				gitlab: {
					url,
					clientId: str(f, 'clientId'),
					clientSecret: str(f, 'clientSecret') || p.gitlab.clientSecret
				}
			}
		});
		return { done: 'GitLab saved.' };
	},
	clear: async ({ request }) => {
		const which = str(await request.formData(), 'provider');
		const p = getSettings().providers;
		if (which === 'oidc')
			saveSettings({
				providers: {
					...p,
					oidc: { issuer: '', clientId: '', clientSecret: '', label: p.oidc.label }
				}
			});
		if (which === 'github')
			saveSettings({ providers: { ...p, github: { clientId: '', clientSecret: '' } } });
		if (which === 'gitlab')
			saveSettings({
				providers: { ...p, gitlab: { url: p.gitlab.url, clientId: '', clientSecret: '' } }
			});
		return { done: 'Removed.' };
	}
} satisfies Actions;
