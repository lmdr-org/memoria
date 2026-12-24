<script lang="ts">
	import SheetHead from '#lib/components/SheetHead.svelte';
	import SignupForm from '#lib/components/SignupForm.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const providers = $derived(
		(['oidc', 'github', 'gitlab'] as const)
			.filter((p) => data.providers[p])
			.map((p) => ({ id: p, label: data.providers[p]!.label }))
	);
</script>

<svelte:head>
	<title>Invitation · {data.instance.name}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<SheetHead
	title="You are invited to {data.instance.name}"
	summary="You will join as {data.role === 'member'
		? 'a member'
		: `a ${data.role}`}. Choose how you sign in."
/>

<div class="ways">
	{#if providers.length}
		<section>
			<h2>With your organisation account</h2>
			<div class="actions">
				{#each providers as p (p.id)}<a class="button primary" href="/login/{p.id}">
						Continue with {p.label}
					</a>{/each}
			</div>
		</section>
	{/if}
	{#if data.localAccounts}
		<section>
			<h2>With email and password</h2>
			<SignupForm {form} submit="Create my account" />
		</section>
	{/if}
</div>

<style>
	.ways {
		display: grid;
		gap: 2.5rem;
		padding-top: 2rem;
		max-width: 34rem;
	}

	h2 {
		font-size: var(--t-base);
		padding-bottom: 0.6rem;
		margin-bottom: 1rem;
		border-bottom: 1px solid var(--ink);
	}
</style>
