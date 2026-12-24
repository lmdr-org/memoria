<script lang="ts">
	import State from './State.svelte';
	import { KIND_LABELS, langAttr, type Kind, type Lang, type StateName } from '#lib/entry.ts';

	interface Row {
		slug: string;
		kind: Kind;
		space: { slug: string; name: string };
		title: string;
		lang: Lang;
		appliesTo: string;
		tokens: number;
		number: number;
		state: StateName;
		updated: string;
	}

	// Local mode: revisions, states and dates are git's; the index would only make them up.
	let {
		rows,
		showSpace = true,
		local = false
	}: { rows: Row[]; showSpace?: boolean; local?: boolean } = $props();
</script>

<div class="table-scroll">
	<table class="spec stack">
		<thead>
			<tr>
				<th scope="col">Entry</th>
				<th scope="col">Type</th>
				{#if showSpace}<th scope="col">Space</th>{/if}
				<th scope="col">Applies to</th>
				<th scope="col" class="num">Size</th>
				{#if !local}
					<th scope="col">State</th>
					<th scope="col">Updated</th>
				{/if}
			</tr>
		</thead>
		<tbody>
			{#each rows as r (r.slug)}
				<tr>
					<td class="entry">
						<a class="row-link" href="/e/{r.slug}" lang={langAttr(r.lang)}>{r.title}</a>
						<span class="sub mono">{r.slug}{local ? '' : ` r${r.number}`}</span>
					</td>
					<td data-label="Type"><span class="kind">{KIND_LABELS[r.kind].one}</span></td>
					{#if showSpace}<td data-label="Space">
							<a href="/s/{r.space.slug}">{r.space.name}</a>
						</td>{/if}
					<td data-label={r.appliesTo ? 'Applies to' : undefined} class="applies">{r.appliesTo}</td>
					<td data-label="Size" class="num nowrap">{r.tokens.toLocaleString('en')} tokens</td>
					{#if !local}
						<td><State state={r.state} /></td>
						<td data-label="Updated" class="nowrap">{r.updated}</td>
					{/if}
				</tr>
			{/each}
		</tbody>
	</table>
</div>

<style>
	.entry {
		min-width: 17rem;
	}

	.entry .row-link {
		font-size: var(--t-base);
		line-height: 1.35;
	}

	.entry .sub.mono {
		font-size: 0.75rem;
	}

	.applies {
		color: var(--ink-2);
		font-size: var(--t-sm);
		max-width: 20rem;
	}

	@media (max-width: 44rem) {
		.entry {
			min-width: 0;
		}
	}
</style>
