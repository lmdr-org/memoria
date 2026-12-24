<script lang="ts">
	import SheetHead from '#lib/components/SheetHead.svelte';
	import EntryTable from '#lib/components/EntryTable.svelte';
	import { cap, counted } from '#lib/entry.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head><title>{data.space.name} · {data.instance.name}</title></svelte:head>

<SheetHead
	title={data.space.name}
	summary={data.space.description || undefined}
	partno={data.space.slug}
>
	{#snippet docline()}
		{#if data.owners.length}
			owners {#each data.owners as h, i (h)}{i ? ', ' : ''}<a href="/u/{h}">@{h}</a>{/each}
		{:else}
			no owners yet: admins approve its standards and skills
		{/if}
	{/snippet}
</SheetHead>

<section class="listing">
	<div class="head">
		<h2>{cap(counted(data.rows.length, 'entry', 'entries'))}</h2>
		{#if !data.demo}<p>
				<a href="/propose?space={data.space.slug}">Propose an entry in {data.space.name}</a>
			</p>{/if}
	</div>
	{#if data.rows.length}
		<EntryTable rows={data.rows} showSpace={false} local={!!data.local} />
	{:else}
		<p class="empty">Nothing here yet.</p>
	{/if}
</section>

<style>
	.listing {
		margin-top: 2.5rem;
	}

	.head {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: baseline;
		gap: 0.5rem 2rem;
		padding-bottom: 0.75rem;
	}

	.head h2 {
		font-size: var(--t-lg);
	}

	.head p {
		font-size: var(--t-sm);
	}

	.empty {
		padding-block: 1.5rem;
		border-top: 1px solid var(--ink);
		color: var(--ink-2);
	}
</style>
