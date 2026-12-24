<script lang="ts">
	import { enhance } from '$app/forms';
	import Section from '#lib/components/Section.svelte';
	import { copyable } from '#lib/copy.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const keep =
		() =>
		async ({ update }: { update: (o?: { reset?: boolean }) => Promise<void> }) =>
			update({ reset: false });
</script>

<svelte:head><title>Sign-in · Admin · {data.instance.name}</title></svelte:head>

{#if form?.error}<p class="flash error" role="alert">{form.error}</p>{/if}
{#if form && 'done' in form && form.done}<p class="flash ok" role="status">{form.done}</p>{/if}

<div {@attach copyable}>
	<Section id="oidc" title="Single sign-on (OpenID Connect)" aux={data.oidc.enabled ? 'on' : 'off'}>
		<p class="lead">
			Keycloak, Authentik, Google Workspace, Microsoft Entra ID, a self-hosted GitLab… Register a
			confidential client with this redirect URI and the scopes <code>openid profile email</code>:
		</p>
		<div class="code">
			<button type="button" class="code-copy" data-copy hidden>Copy</button>
			<pre><code>{data.origin}/login/oidc/callback</code></pre>
		</div>
		{#if data.oidc.locked}
			<p class="muted">Set by environment variables (<code>OIDC_*</code>); change it there.</p>
		{:else}
			<form method="POST" action="?/oidc" use:enhance={keep} class="provider">
				<div class="field wide">
					<label for="issuer">Issuer URL</label>
					<input
						id="issuer"
						name="issuer"
						type="url"
						value={data.oidc.issuer}
						placeholder="https://sso.example.com/realms/acme"
					/>
				</div>
				<div class="field">
					<label for="oidc-id">Client id</label>
					<input id="oidc-id" name="clientId" value={data.oidc.clientId} />
				</div>
				<div class="field">
					<label for="oidc-secret">Client secret</label>
					<input
						id="oidc-secret"
						name="clientSecret"
						type="password"
						autocomplete="off"
						placeholder={data.oidc.hasSecret ? 'saved; leave empty to keep it' : ''}
					/>
				</div>
				<div class="field wide">
					<label for="oidc-label">Button label</label>
					<input id="oidc-label" name="label" value={data.oidc.label} placeholder="Acme SSO" />
				</div>
				<div class="actions wide">
					<button class="button primary" type="submit">Save single sign-on</button>
					{#if data.oidc.enabled}<button
							class="linkish"
							formaction="?/clear"
							name="provider"
							value="oidc"
						>
							Turn off
						</button>{/if}
				</div>
			</form>
		{/if}
	</Section>

	<Section id="github" title="GitHub" aux={data.github.enabled ? 'on' : 'off'}>
		<p class="lead">
			Create an OAuth app under GitHub, Settings, Developer settings, with this callback URL:
		</p>
		<div class="code">
			<button type="button" class="code-copy" data-copy hidden>Copy</button>
			<pre><code>{data.origin}/login/github/callback</code></pre>
		</div>
		{#if data.github.locked}
			<p class="muted">Set by environment variables (<code>GITHUB_*</code>).</p>
		{:else}
			<form method="POST" action="?/github" use:enhance={keep} class="provider">
				<div class="field">
					<label for="gh-id">Client id</label>
					<input id="gh-id" name="clientId" value={data.github.clientId} />
				</div>
				<div class="field">
					<label for="gh-secret">Client secret</label>
					<input
						id="gh-secret"
						name="clientSecret"
						type="password"
						autocomplete="off"
						placeholder={data.github.hasSecret ? 'saved; leave empty to keep it' : ''}
					/>
				</div>
				<div class="actions wide">
					<button class="button" type="submit">Save GitHub</button>
					{#if data.github.enabled}<button
							class="linkish"
							formaction="?/clear"
							name="provider"
							value="github"
						>
							Turn off
						</button>{/if}
				</div>
			</form>
		{/if}
	</Section>

	<Section id="gitlab" title="GitLab" aux={data.gitlab.enabled ? 'on' : 'off'}>
		<p class="lead">
			Create an application with the <code>read_user</code> scope and this redirect URI:
		</p>
		<div class="code">
			<button type="button" class="code-copy" data-copy hidden>Copy</button>
			<pre><code>{data.origin}/login/gitlab/callback</code></pre>
		</div>
		{#if data.gitlab.locked}
			<p class="muted">Set by environment variables (<code>GITLAB_*</code>).</p>
		{:else}
			<form method="POST" action="?/gitlab" use:enhance={keep} class="provider">
				<div class="field wide">
					<label for="gl-url">GitLab URL</label>
					<input id="gl-url" name="url" type="url" value={data.gitlab.url} />
				</div>
				<div class="field">
					<label for="gl-id">Application id</label>
					<input id="gl-id" name="clientId" value={data.gitlab.clientId} />
				</div>
				<div class="field">
					<label for="gl-secret">Secret</label>
					<input
						id="gl-secret"
						name="clientSecret"
						type="password"
						autocomplete="off"
						placeholder={data.gitlab.hasSecret ? 'saved; leave empty to keep it' : ''}
					/>
				</div>
				<div class="actions wide">
					<button class="button" type="submit">Save GitLab</button>
					{#if data.gitlab.enabled}<button
							class="linkish"
							formaction="?/clear"
							name="provider"
							value="gitlab"
						>
							Turn off
						</button>{/if}
				</div>
			</form>
		{/if}
	</Section>
</div>

<style>
	.lead {
		max-width: var(--measure);
		color: var(--ink-2);
	}

	.code {
		max-width: 46rem;
	}

	.provider {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 0.9rem 1.25rem;
		max-width: 46rem;
		margin-top: 1rem;
	}

	.provider .field + .field {
		margin-top: 0;
	}

	.wide {
		grid-column: 1 / -1;
	}

	@media (max-width: 44rem) {
		.provider {
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
