import { defineEnvVars } from '@sveltejs/kit/env';
import { building } from '$app/env';

const optional = (value: string | undefined) => (value ? value : undefined);

const flag = (fallback: boolean) => (value: string | undefined) => {
	if (value === undefined || value === '') return fallback;
	return ['1', 'true', 'yes', 'on'].includes(value.toLowerCase());
};

// Everything else is configured from the Admin pages and stored in the database.
// Provider variables, when set, take precedence over what the Admin pages hold.
export const variables = defineEnvVars({
	DATABASE_URL: {
		description:
			'Path of the SQLite database file. Defaults to memoria.db. Ignored in local mode, where the index lives in memory.',
		schema: (value) => value || (building ? ':memory:' : undefined)
	},
	MEMORIA_IMAGE: {
		description:
			'The container image people run Memoria from, shown in the instructions for a project-local Memoria. Set at build time.',
		schema: (value) => value || 'memoria:latest'
	},
	MEMORIA_DIR: {
		description:
			"Local mode: the folder of Memoria Markdown files, usually a project's .memoria/ mounted into the container. The files are the source of truth; review happens in git.",
		schema: optional
	},
	MEMORIA_DEMO: {
		description:
			'Demonstration: an invented organisation, in memory, read only. Nothing is stored and nobody signs in.',
		schema: flag(false)
	},
	MIGRATIONS_DIR: {
		description: 'Folder holding the Drizzle migrations. Defaults to ./drizzle.',
		schema: (value) => value || 'drizzle'
	},
	OIDC_ISSUER: { description: 'OpenID Connect issuer URL.', schema: optional },
	OIDC_CLIENT_ID: { description: 'OpenID Connect client id.', schema: optional },
	OIDC_CLIENT_SECRET: { description: 'OpenID Connect client secret.', schema: optional },
	OIDC_LABEL: { description: 'Name on the sign-in button, e.g. "Acme SSO".', schema: optional },
	GITHUB_CLIENT_ID: { description: 'GitHub OAuth app client id.', schema: optional },
	GITHUB_CLIENT_SECRET: { description: 'GitHub OAuth app client secret.', schema: optional },
	GITLAB_URL: {
		description: 'Base URL of the GitLab instance used for sign-in.',
		schema: optional
	},
	GITLAB_CLIENT_ID: { description: 'GitLab OAuth application id.', schema: optional },
	GITLAB_CLIENT_SECRET: { description: 'GitLab OAuth application secret.', schema: optional },
	MEMORIA_ADMINS: {
		description:
			'Comma-separated accounts made admins when they sign in, as provider:handle (oidc:jane, github:octocat).',
		schema: (value) =>
			(value ?? '')
				.split(',')
				.map((s) => s.trim().toLowerCase())
				.filter(Boolean)
	},
	DEV_LOGIN: {
		description: 'Allow password-less sign-in as any handle. Only honoured by the dev server.',
		schema: flag(false)
	}
});
