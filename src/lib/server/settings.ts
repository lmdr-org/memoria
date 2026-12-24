import * as env from '$app/env/private';
import { db } from './db/index.ts';
import { setting } from './db/schema.ts';
import { LOCAL, localConfig } from './local/mode.ts';

export interface ProviderSettings {
	oidc: { issuer: string; clientId: string; clientSecret: string; label: string };
	github: { clientId: string; clientSecret: string };
	gitlab: { url: string; clientId: string; clientSecret: string };
}

export interface Settings {
	/** Set once the first admin exists. */
	setupDone: boolean;
	name: string;
	description: string;
	/** Who can read: everyone, or signed-in members (agents then need a token). */
	visibility: 'public' | 'members';
	/** Whether anyone who can sign in becomes a member, or only invited people. */
	join: 'open' | 'invite';
	/** Local email-and-password accounts. */
	localAccounts: boolean;
	/** Recipes: current at once and reviewed afterwards, or reviewed first. */
	recipePublishing: 'immediate' | 'review';
	/** Approvals that make a recipe revision reviewed. */
	recipeQuorum: number;
	/** Approvals from space owners that publish a standard or a skill. */
	standardQuorum: number;
	/** Reviewed recipes after which a member becomes a reviewer. 0 turns it off. */
	reviewerAfter: number;
	/** Revisions waiting for review that one account may have. */
	maxPending: number;
	/**
	 * Whether someone who may approve can approve their own revision even when
	 * others could; the sign-off and the provenance then say so.
	 */
	selfReview: boolean;
	/** Set the first time an agent connects over MCP, for the first steps. */
	agentSeen: boolean;
	providers: ProviderSettings;
}

export const DEFAULTS: Settings = {
	setupDone: false,
	name: 'Memoria',
	description: 'Our standards, recipes and skills, for people and for their agents.',
	visibility: 'members',
	join: 'invite',
	localAccounts: true,
	recipePublishing: 'immediate',
	recipeQuorum: 1,
	standardQuorum: 1,
	reviewerAfter: 5,
	maxPending: 10,
	selfReview: false,
	agentSeen: false,
	providers: {
		oidc: { issuer: '', clientId: '', clientSecret: '', label: 'Single sign-on' },
		github: { clientId: '', clientSecret: '' },
		gitlab: { url: 'https://gitlab.com', clientId: '', clientSecret: '' }
	}
};

let cache: Settings | null = null;

function load(): Settings {
	const rows = db.select().from(setting).all();
	const stored = Object.fromEntries(rows.map((r) => [r.key, r.value])) as Partial<Settings>;
	return {
		...DEFAULTS,
		...stored,
		providers: {
			oidc: { ...DEFAULTS.providers.oidc, ...stored.providers?.oidc },
			github: { ...DEFAULTS.providers.github, ...stored.providers?.github },
			gitlab: { ...DEFAULTS.providers.gitlab, ...stored.providers?.gitlab }
		}
	};
}

export function getSettings(): Settings {
	const s = (cache ??= load());
	if (!LOCAL) return s;
	// Local mode: the folder names the project; git does the reviewing.
	const { name, description } = localConfig();
	return {
		...s,
		setupDone: true,
		name,
		description,
		visibility: 'public',
		join: 'invite',
		localAccounts: false,
		recipePublishing: 'immediate',
		selfReview: true
	};
}

/** The name an agent knows this Memoria by when several are connected: memoria-acme. */
export function serverName() {
	const slug = getSettings()
		.name.toLowerCase()
		.normalize('NFKD')
		.replace(/[\u0300-\u036f]/g, '')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '')
		.slice(0, 40);
	return slug && slug !== 'memoria' ? `memoria-${slug}` : 'memoria';
}

export function saveSettings(patch: Partial<Settings>) {
	for (const [key, value] of Object.entries(patch)) {
		db.insert(setting)
			.values({ key, value })
			.onConflictDoUpdate({ target: setting.key, set: { value } })
			.run();
	}
	cache = null;
	return getSettings();
}

export function forgetSettings() {
	cache = null;
}

/** Provider configuration, environment variables first. */
export function providerConfig() {
	const p = getSettings().providers;
	const oidc = {
		issuer: (env.OIDC_ISSUER ?? p.oidc.issuer).replace(/\/+$/, ''),
		clientId: env.OIDC_CLIENT_ID ?? p.oidc.clientId,
		clientSecret: env.OIDC_CLIENT_SECRET ?? p.oidc.clientSecret,
		label: env.OIDC_LABEL ?? p.oidc.label
	};
	const github = {
		clientId: env.GITHUB_CLIENT_ID ?? p.github.clientId,
		clientSecret: env.GITHUB_CLIENT_SECRET ?? p.github.clientSecret
	};
	const gitlab = {
		url: (env.GITLAB_URL ?? p.gitlab.url).replace(/\/+$/, ''),
		clientId: env.GITLAB_CLIENT_ID ?? p.gitlab.clientId,
		clientSecret: env.GITLAB_CLIENT_SECRET ?? p.gitlab.clientSecret
	};
	return {
		oidc: { ...oidc, enabled: !!(oidc.issuer && oidc.clientId && oidc.clientSecret) },
		github: { ...github, enabled: !!(github.clientId && github.clientSecret) },
		gitlab: { ...gitlab, enabled: !!(gitlab.clientId && gitlab.clientSecret) },
		locked: {
			oidc: !!(env.OIDC_ISSUER || env.OIDC_CLIENT_ID || env.OIDC_CLIENT_SECRET),
			github: !!(env.GITHUB_CLIENT_ID || env.GITHUB_CLIENT_SECRET),
			gitlab: !!(env.GITLAB_URL || env.GITLAB_CLIENT_ID || env.GITLAB_CLIENT_SECRET)
		}
	};
}
