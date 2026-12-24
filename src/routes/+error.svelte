<script lang="ts">
	import { page } from '$app/state';
	import SheetHead from '#lib/components/SheetHead.svelte';
</script>

<svelte:head>
	<title>{page.status} · Memoria</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<SheetHead
	title={page.status === 404 ? 'Not found' : 'Something failed'}
	summary={page.error?.message ?? 'Unknown error.'}
	partno={String(page.status)}
/>

<div class="next">
	{#if page.status === 404}
		<form role="search" method="GET" action="/" class="search">
			<label for="q" class="visually-hidden">Search entries</label>
			<input id="q" name="q" type="search" placeholder="Search the entries" />
			<button class="button primary" type="submit">Search</button>
		</form>
	{/if}
	<p><a href="/">All entries</a></p>
</div>

<style>
	.next {
		padding-top: 2rem;
		display: grid;
		gap: 1.25rem;
		max-width: 40rem;
	}

	.search {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		gap: 0.5rem;
	}
</style>
