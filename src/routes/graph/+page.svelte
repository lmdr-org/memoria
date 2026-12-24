<script lang="ts">
	import SheetHead from '#lib/components/SheetHead.svelte';
	import Graph from '#lib/components/Graph.svelte';
	import { cap, counted } from '#lib/entry.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const l = $derived(data.layout);
</script>

<svelte:head><title>Graph · {data.instance.name}</title></svelte:head>

<SheetHead
	title="Graph of projects"
	summary="How the projects are built on one another. Each band is a suite; projects on the left are built on those to their right. Point at a project to see what it uses and what uses it."
>
	{#snippet side()}
		<dl class="access">
			<dt>Projects</dt>
			<dd>{data.count}</dd>
			<dt>Relations</dt>
			<dd>{data.relations}</dd>
		</dl>
	{/snippet}
</SheetHead>

{#if data.relations}
	<p class="legend">
		<span class="key">
			A <svg width="34" height="8" aria-hidden="true"><path d="M1 4h32" /></svg> B
		</span>
		A uses B. A figure in vermilion counts a project's open tasks; each name opens its datasheet, where
		<em>Graph</em> shows what is around it.
	</p>
	<Graph
		label="Graph of projects"
		width={l.width}
		height={l.height}
		nodes={l.nodes}
		edges={l.edges}
		lanes={l.lanes}
		gutter={l.gutter}
	/>
{:else}
	<div class="empty">
		<p>
			No project datasheet names a relation yet. A project datasheet says what it is part of with
			<code>part_of: suite-slug</code> in its front matter, and what it is built on in a
			<code>## Uses</code> table:
		</p>
		<pre><code
				>| Project | What for |
| --- | --- |
| accounts | sign-in, called over HTTP |</code
			></pre>
	</div>
{/if}

{#if data.untied.length && data.relations}
	<section class="untied" aria-labelledby="untied-h">
		<h2 id="untied-h">Not tied to anything yet</h2>
		<p>
			{cap(counted(data.untied.length, 'project'))} whose datasheet names no suite and no project it uses,
			and that no other project uses. They sit in the first column.
		</p>
		<ul>
			{#each data.untied as p (p.slug)}<li><a href="/e/{p.slug}">{p.title}</a></li>{/each}
		</ul>
	</section>
{/if}

<style>
	.access {
		display: grid;
		grid-template-columns: max-content max-content;
		justify-content: end;
		gap: 0.35rem 1rem;
		margin-top: 0.25rem;
		font-size: var(--t-sm);
		font-variant-numeric: tabular-nums;
	}

	.access dt {
		color: var(--ink-3);
	}

	.legend {
		margin-top: 1.25rem;
		font-size: var(--t-sm);
		color: var(--ink-2);
		max-width: var(--measure);
	}

	.key {
		margin-right: 0.75rem;
		font-weight: 700;
		color: var(--ink);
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

	.empty {
		margin-top: 2rem;
		max-width: var(--measure);
	}

	.empty pre {
		margin-top: 1rem;
	}

	.untied {
		margin-top: 3rem;
		max-width: var(--measure);
	}

	.untied h2 {
		font-size: var(--t-lg);
		padding-bottom: 0.6rem;
		border-bottom: 1px solid var(--ink);
	}

	.untied p {
		margin-top: 0.75rem;
		color: var(--ink-2);
	}

	.untied ul {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem 1.25rem;
		margin: 0.75rem 0 0;
		padding: 0;
		list-style: none;
	}
</style>
