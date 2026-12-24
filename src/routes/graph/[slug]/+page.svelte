<script lang="ts">
	import SheetHead from '#lib/components/SheetHead.svelte';
	import Graph from '#lib/components/Graph.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const l = $derived(data.layout);
	const nodes = $derived([
		{ ...l.center, center: true },
		...l.left,
		...l.right,
		...l.entries.map((e) => ({ ...e, entry: true }))
	]);
	const groups = $derived(l.groups.map((g) => ({ ...g, x: l.center.x + 16 })));
</script>

<svelte:head><title>Graph of {data.title} · {data.instance.name}</title></svelte:head>

<SheetHead title="Graph of {data.title}" summary={data.summary} partno={data.slug} small>
	{#snippet docline()}
		<a href="/e/{data.slug}">Datasheet</a> · <a href="/graph">Every project</a>
	{/snippet}
</SheetHead>

<p class="legend">
	<span class="key"
		><svg width="34" height="8" aria-hidden="true"><path d="M1 4h32" /></svg> uses or is part of</span
	>
	<span class="key"
		><svg width="34" height="8" aria-hidden="true"><path class="link" d="M1 4h32" /></svg> links to</span
	>
	<span class="key"
		><svg width="34" height="8" aria-hidden="true"><path class="plan" d="M1 4h32" /></svg> a plan's tasks
		reach it</span
	>
</p>

<Graph
	label="Graph of {data.title}"
	width={l.width}
	height={l.height}
	{nodes}
	edges={l.edges}
	columns={l.columns}
	{groups}
/>

{#if !l.left.length && !l.right.length}
	<p class="none">
		Nothing ties {data.title} to another project yet. Its datasheet can name the suite it is part of (<code
			>part_of:</code
		>) and the projects it uses (<code>## Uses</code>).
	</p>
{/if}

<style>
	.legend {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem 1.75rem;
		margin-top: 1.25rem;
		font-size: var(--t-sm);
		color: var(--ink-2);
	}

	.key {
		white-space: nowrap;
	}

	.key svg {
		display: inline-block;
		vertical-align: middle;
	}

	.key path {
		stroke: var(--ink);
		fill: none;
	}

	.key path.link {
		stroke-dasharray: 1 3;
		stroke-linecap: round;
	}

	.key path.plan {
		stroke-dasharray: 5 3;
	}

	.none {
		margin-top: 1.5rem;
		max-width: var(--measure);
		color: var(--ink-2);
	}
</style>
