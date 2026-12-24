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
	<title>Join · {data.instance.name}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<SheetHead
	title="Join {data.instance.name}"
	summary="Members propose entries, edit them, and connect their agents."
/>

<div class="ways">
	{#if providers.length}
		<div class="actions">
			{#each providers as p (p.id)}<a class="button primary" href="/login/{p.id}">
					Continue with {p.label}
				</a>{/each}
		</div>
	{/if}
	{#if data.localAccounts}<SignupForm {form} submit="Create my account" />{/if}
</div>

<style>
	.ways {
		display: grid;
		gap: 2rem;
		padding-top: 2rem;
	}
</style>
