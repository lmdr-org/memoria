<script lang="ts">
	import { SvelteSet } from 'svelte/reactivity';
	import { ROW, type Lane, type PlacedEdge, type PlacedNode } from '#lib/graph.ts';

	type Node = PlacedNode & {
		/** An entry of the project, not a project: set smaller, linked as an entry. */
		entry?: boolean;
		kind?: string;
		total?: number;
		/** The project the page is about. */
		center?: boolean;
	};

	interface Props {
		width: number;
		height: number;
		nodes: Node[];
		edges: PlacedEdge[];
		lanes?: Lane[];
		gutter?: number;
		columns?: { x: number; label: string }[];
		groups?: { label: string; y: number; x: number }[];
		label: string;
	}

	let {
		width,
		height,
		nodes,
		edges,
		lanes = [],
		gutter = 0,
		columns = [],
		groups = [],
		label
	}: Props = $props();

	// The node under the pointer or the focus: its edges and neighbours stand out.
	let focus = $state<string | null>(null);
	const near = $derived.by(() => {
		const s = new SvelteSet<string>();
		if (!focus) return s;
		s.add(focus);
		for (const e of edges) {
			if (e.from === focus) s.add(e.to);
			if (e.to === focus) s.add(e.from);
		}
		return s;
	});
	const top = $derived(columns.length ? 28 : 0);
	const mid = ROW / 2;
	const shown = (n: Node) => (n.entry ? n.title : n.slug);
	const tasks = (n: Node) =>
		n.open
			? ` ${n.open} open task${n.open === 1 ? '' : 's'}${n.total ? ` of ${n.total}` : ''}.`
			: '';
	const tip = (n: Node) =>
		n.entry ? `${n.summary}.${tasks(n)}` : `${n.title}. ${n.summary}${tasks(n)}`;
</script>

<figure class="graph" aria-label={label}>
	<svg
		viewBox="0 {-top} {width + 8} {height + top + 8}"
		width={width + 8}
		height={height + top + 8}
		role="img"
		aria-label={label}
		class:focused={!!focus}
	>
		{#each columns as c (c.x)}
			<text class="col" x={c.x} y={-top + 12}>{c.label}</text>
		{/each}
		{#each lanes as l (l.id)}
			<line class="lane" x1="0" x2={width + 8} y1={l.y} y2={l.y} />
			{#if l.slug}
				<a href="/e/{l.slug}"><text class="lane-label" x="0" y={l.y + 24}>{l.label}</text></a>
			{:else}
				<text class="lane-label muted" x="0" y={l.y + 24}>{l.label}</text>
			{/if}
		{/each}
		{#if gutter}<line class="lane" x1="0" x2={width + 8} y1={height} y2={height} />{/if}
		{#each groups as g (g.label)}
			<text class="group" x={g.x} y={g.y}>{g.label}</text>
		{/each}

		{#each edges as e (`${e.from}>${e.to}`)}
			<path
				class="edge {e.kind}"
				class:on={!!focus && (e.from === focus || e.to === focus)}
				d={e.d}
			>
				<title>{e.from} → {e.to}{e.note ? `: ${e.note}` : ''}</title>
			</path>
		{/each}

		{#each nodes as n (n.slug)}
			<a
				href="/e/{n.slug}"
				class="node"
				class:entry={n.entry}
				class:center={n.center}
				class:missing={n.missing}
				class:near={near.has(n.slug)}
				onmouseenter={() => (focus = n.slug)}
				onmouseleave={() => (focus = null)}
				onfocus={() => (focus = n.slug)}
				onblur={() => (focus = null)}
			>
				<title>{tip(n)}</title>
				<rect class="hit" x={n.x} y={n.y} width={n.w} height={ROW} />
				<line class="row" x1={n.x} x2={n.x + n.w} y1={n.y + ROW - 4} y2={n.y + ROW - 4} />
				<text class="name" x={n.x} y={n.y + mid + 4}>{shown(n)}</text>
				{#if n.open}
					<text class="open" x={n.x + n.w} y={n.y + mid + 4} text-anchor="end">
						{n.open}{n.total ? `/${n.total}` : ''}
					</text>
				{/if}
			</a>
		{/each}
	</svg>
</figure>

<style>
	.graph {
		margin: 1.5rem 0 0;
		overflow-x: auto;
		/* Wide graphs scroll on their own; the page does not. */
		max-width: 100%;
	}

	svg {
		display: block;
		font-family: var(--sans);
	}

	.col {
		font-size: 11px;
		font-weight: 650;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		font-variation-settings: 'wdth' 88;
		fill: var(--ink-3);
	}

	.lane {
		stroke: var(--rule);
		stroke-width: 1;
	}

	.lane-label {
		font-size: 12px;
		font-weight: 650;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		font-variation-settings: 'wdth' 88;
		fill: var(--ink);
	}

	a:hover .lane-label {
		text-decoration: underline;
		text-decoration-color: var(--spot);
	}

	.lane-label.muted {
		fill: var(--ink-3);
	}

	.group {
		font-size: 10.5px;
		font-weight: 700;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		font-variation-settings: 'wdth' 88;
		fill: var(--ink-3);
	}

	.edge {
		fill: none;
		stroke: var(--rule);
		stroke-width: 1;
		transition:
			stroke 150ms ease-out,
			opacity 150ms ease-out;
	}

	.edge.link {
		stroke-dasharray: 1 3;
		stroke-linecap: round;
	}

	.edge.plan {
		stroke-dasharray: 5 3;
	}

	.focused .edge {
		opacity: 0.35;
	}

	.focused .edge.on {
		opacity: 1;
		stroke: var(--ink);
		stroke-width: 1.5;
	}

	.node {
		text-decoration: none;
	}

	.hit {
		fill: transparent;
	}

	.row {
		stroke: var(--rule-faint);
		stroke-width: 1;
	}

	.name {
		font-size: 14px;
		font-weight: 720;
		font-variation-settings: 'wdth' 72;
		fill: var(--ink);
	}

	.entry .name {
		font-size: 13px;
		font-weight: 450;
		font-variation-settings: 'wdth' 100;
		fill: var(--ink-2);
	}

	.center .name {
		font-size: 17px;
	}

	.center .row {
		stroke: var(--ink);
		stroke-width: 2;
	}

	.missing .name {
		fill: var(--ink-3);
		font-style: italic;
	}

	.open {
		font-size: 11px;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		fill: var(--spot-text);
	}

	.focused .node:not(.near) .name {
		fill: var(--ink-3);
	}

	.node.near .row,
	.node:focus-visible .row {
		stroke: var(--ink);
	}

	.node:focus-visible {
		outline: none;
	}

	.node:focus-visible .name {
		text-decoration: underline;
		text-decoration-color: var(--spot);
	}
</style>
