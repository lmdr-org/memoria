<script lang="ts">
	import SheetHead from '#lib/components/SheetHead.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const q = $derived(data.next === '/' ? '' : `?next=${encodeURIComponent(data.next)}`);
	const providers = $derived(
		(['oidc', 'github', 'gitlab'] as const)
			.filter((p) => data.providers[p])
			.map((p) => ({ id: p, label: data.providers[p]!.label }))
	);
	// svelte-ignore state_referenced_locally
	let login = $state(form && 'login' in form ? (form.login ?? '') : '');
	// svelte-ignore state_referenced_locally
	let handle = $state(form && 'handle' in form ? (form.handle ?? '') : '');
</script>

<svelte:head>
	<title>Sign in · {data.instance.name}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<SheetHead
	title="Sign in"
	summary={data.instance.visibility === 'public'
		? 'Reading needs no account. Sign in to propose entries, review them, and create tokens for your agents.'
		: `${data.instance.name} is for its members. Sign in to read it, contribute, and connect your agents.`}
/>

{#if data.failed}<p class="flash error" role="alert">
		Sign-in did not complete: {data.failed}
	</p>{/if}

<div class="ways">
	{#if providers.length}
		<section aria-labelledby="sso-h">
			<h2 id="sso-h">With your organisation account</h2>
			<div class="actions">
				{#each providers as p (p.id)}
					<a class="button primary" href="/login/{p.id}{q}">Continue with {p.label}</a>
				{/each}
			</div>
		</section>
	{/if}

	{#if data.localAccounts}
		<section aria-labelledby="local-h">
			<h2 id="local-h">With email and password</h2>
			<form method="POST" action="?/local{q ? `&${q.slice(1)}` : ''}" class="local">
				<div class="field">
					<label for="login">Email or handle</label>
					<input id="login" name="login" autocomplete="username" required bind:value={login} />
				</div>
				<div class="field">
					<label for="password">Password</label>
					<input
						id="password"
						name="password"
						type="password"
						autocomplete="current-password"
						required
						aria-invalid={form && 'localError' in form && form.localError ? 'true' : undefined}
						aria-describedby={form && 'localError' in form && form.localError
							? 'local-error'
							: undefined}
					/>
				</div>
				{#if form && 'localError' in form && form.localError}<p class="error" id="local-error">
						{form.localError}
					</p>{/if}
				<button class="button" type="submit">Sign in</button>
			</form>
			<p class="muted small">
				{#if data.join === 'open'}No account yet? <a href="/join">Create one</a>.{:else}Accounts are
					by invitation: ask an admin for a link.{/if}
				Forgot your password? An admin can send you a reset link.
			</p>
		</section>
	{/if}

	{#if !providers.length && !data.localAccounts}
		<p class="muted">
			No way to sign in is configured. The admin turns one on under Admin, then Sign-in.
		</p>
	{/if}

	{#if data.devLogin}
		<form method="POST" action="?/dev{q ? `&${q.slice(1)}` : ''}" class="dev">
			<h2>Development sign-in</h2>
			<p class="muted small">
				This dev server lets you sign in as any handle. A production build never does.
			</p>
			<div class="field">
				<label for="handle">Handle</label>
				<div class="row">
					<input
						id="handle"
						name="handle"
						required
						bind:value={handle}
						aria-invalid={form && 'devError' in form && form.devError ? 'true' : undefined}
					/>
					<button class="button" type="submit">Sign in</button>
				</div>
				{#if form && 'devError' in form && form.devError}<p class="error">{form.devError}</p>{/if}
			</div>
		</form>
	{/if}
</div>

<style>
	.ways {
		max-width: 34rem;
		display: grid;
		gap: 2.5rem;
		padding-top: 2rem;
	}

	h2 {
		font-size: var(--t-base);
		padding-bottom: 0.6rem;
		margin-bottom: 1rem;
		border-bottom: 1px solid var(--ink);
	}

	.local {
		display: grid;
		gap: 1rem;
	}

	.local .field + .field {
		margin-top: 0;
	}

	.local .button {
		justify-self: start;
	}

	.small {
		margin-top: 0.75rem;
		font-size: var(--t-sm);
	}

	.error {
		color: var(--spot-text);
		font-weight: 600;
		font-size: var(--t-sm);
	}

	.dev {
		padding-top: 1.25rem;
		border-top: 1px solid var(--rule);
	}

	.dev h2 {
		border: 0;
		margin: 0;
		padding: 0;
	}

	.row {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		gap: 0.5rem;
	}
</style>
