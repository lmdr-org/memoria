import {
	CodeChallengeMethod,
	GitHub,
	GitLab,
	OAuth2Client,
	generateCodeVerifier,
	generateState
} from 'arctic';
import type { ProviderProfile } from './auth.ts';
import { providerConfig } from './settings.ts';

export type Provider = 'oidc' | 'github' | 'gitlab';
export const PROVIDERS: Provider[] = ['oidc', 'github', 'gitlab'];

const callback = (origin: string, p: Provider) => `${origin}/login/${p}/callback`;

interface Discovery {
	authorization_endpoint: string;
	token_endpoint: string;
	userinfo_endpoint: string;
}

const discovered = new Map<string, { at: number; doc: Discovery }>();

async function discover(issuer: string): Promise<Discovery> {
	const hit = discovered.get(issuer);
	if (hit && Date.now() - hit.at < 3_600_000) return hit.doc;
	const res = await fetch(`${issuer}/.well-known/openid-configuration`);
	if (!res.ok) throw new Error(`OIDC discovery answered ${res.status}`);
	const doc = (await res.json()) as Discovery;
	if (!doc.authorization_endpoint || !doc.token_endpoint || !doc.userinfo_endpoint) {
		throw new Error('OIDC discovery document is missing endpoints');
	}
	discovered.set(issuer, { at: Date.now(), doc });
	return doc;
}

export function enabledProviders() {
	const c = providerConfig();
	return {
		oidc: c.oidc.enabled ? { label: c.oidc.label || 'Single sign-on' } : null,
		github: c.github.enabled ? { label: 'GitHub' } : null,
		gitlab: c.gitlab.enabled ? { label: `GitLab (${new URL(c.gitlab.url).host})` } : null
	};
}

/** The URL to send the browser to, plus what to keep in cookies until it comes back. */
export async function authorizationURL(p: Provider, origin: string) {
	const c = providerConfig();
	const state = generateState();
	if (p === 'github') {
		const url = new GitHub(
			c.github.clientId,
			c.github.clientSecret,
			callback(origin, p)
		).createAuthorizationURL(state, ['read:user', 'user:email']);
		return { url, state, verifier: null };
	}
	if (p === 'gitlab') {
		const url = new GitLab(
			c.gitlab.url,
			c.gitlab.clientId,
			c.gitlab.clientSecret,
			callback(origin, p)
		).createAuthorizationURL(state, ['read_user']);
		return { url, state, verifier: null };
	}
	const doc = await discover(c.oidc.issuer);
	const verifier = generateCodeVerifier();
	const url = new OAuth2Client(
		c.oidc.clientId,
		c.oidc.clientSecret,
		callback(origin, p)
	).createAuthorizationURLWithPKCE(
		doc.authorization_endpoint,
		state,
		CodeChallengeMethod.S256,
		verifier,
		['openid', 'profile', 'email']
	);
	return { url, state, verifier };
}

/** Exchanges the code and reads the identity behind it. */
export async function completeSignIn(
	p: Provider,
	origin: string,
	code: string,
	verifier: string | null
): Promise<ProviderProfile> {
	const c = providerConfig();

	if (p === 'github') {
		const tokens = await new GitHub(
			c.github.clientId,
			c.github.clientSecret,
			callback(origin, p)
		).validateAuthorizationCode(code);
		const headers = {
			authorization: `Bearer ${tokens.accessToken()}`,
			'user-agent': 'memoria',
			accept: 'application/vnd.github+json'
		};
		const res = await fetch('https://api.github.com/user', { headers });
		if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
		const u = (await res.json()) as {
			id: number;
			login: string;
			name: string | null;
			email: string | null;
			created_at?: string;
		};
		return {
			provider: 'github',
			providerUserId: String(u.id),
			handle: u.login,
			name: u.name,
			email: u.email,
			createdAt: u.created_at ? new Date(u.created_at) : null
		};
	}

	if (p === 'gitlab') {
		const tokens = await new GitLab(
			c.gitlab.url,
			c.gitlab.clientId,
			c.gitlab.clientSecret,
			callback(origin, p)
		).validateAuthorizationCode(code);
		const res = await fetch(`${c.gitlab.url}/api/v4/user`, {
			headers: { authorization: `Bearer ${tokens.accessToken()}` }
		});
		if (!res.ok) throw new Error(`GitLab answered ${res.status}`);
		const u = (await res.json()) as {
			id: number;
			username: string;
			name: string | null;
			email?: string;
			created_at?: string;
		};
		return {
			provider: 'gitlab',
			providerUserId: String(u.id),
			handle: u.username,
			name: u.name,
			email: u.email ?? null,
			createdAt: u.created_at ? new Date(u.created_at) : null
		};
	}

	const doc = await discover(c.oidc.issuer);
	const tokens = await new OAuth2Client(
		c.oidc.clientId,
		c.oidc.clientSecret,
		callback(origin, p)
	).validateAuthorizationCode(doc.token_endpoint, code, verifier);
	// The token came straight from the issuer's token endpoint over TLS; userinfo is the identity.
	const res = await fetch(doc.userinfo_endpoint, {
		headers: { authorization: `Bearer ${tokens.accessToken()}` }
	});
	if (!res.ok) throw new Error(`OIDC userinfo answered ${res.status}`);
	const u = (await res.json()) as {
		sub: string;
		preferred_username?: string;
		nickname?: string;
		name?: string;
		email?: string;
	};
	if (!u.sub) throw new Error('OIDC userinfo has no subject');
	return {
		provider: 'oidc',
		providerUserId: u.sub,
		handle:
			u.preferred_username || u.nickname || u.email?.split('@')[0] || `user-${u.sub.slice(0, 8)}`,
		name: u.name ?? null,
		email: u.email ?? null,
		createdAt: null
	};
}
