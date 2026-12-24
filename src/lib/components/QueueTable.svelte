<script lang="ts">
	import State from './State.svelte';
	import { KIND_LABELS, counted, type Kind } from '#lib/entry.ts';

	interface Row {
		id: number;
		slug: string;
		kind: Kind;
		space: { slug: string; name: string };
		number: number;
		title: string;
		message: string;
		createdAt: string;
		author: { handle: string };
		live: boolean;
		isNew: boolean;
		stale: boolean;
		quorum: number;
		approvals: number;
		objections: number;
		flags: number;
		ownedByViewer: boolean;
		reviewedByViewer: boolean;
	}

	let { rows }: { rows: Row[] } = $props();
</script>

<div class="table-scroll">
	<table class="spec stack">
		<thead>
			<tr>
				<th scope="col">Revision</th>
				<th scope="col">Type</th>
				<th scope="col">Situation</th>
				<th scope="col">Author</th>
				<th scope="col">Filed</th>
				<th scope="col" class="num">Checks</th>
				<th scope="col" class="num">Approvals</th>
			</tr>
		</thead>
		<tbody>
			{#each rows as q (q.id)}
				<tr>
					<td>
						<a class="row-link" href="/r/{q.id}">{q.title}</a>
						<span class="sub"><span class="mono">{q.slug}</span> r{q.number} · {q.message}</span>
					</td>
					<td data-label="Type">
						<span class="kind">{KIND_LABELS[q.kind].one}</span><span class="sub">
							{q.space.name}
						</span>
					</td>
					<td data-label="Situation">
						{#if q.stale}<State state="superseded" />{:else if q.live}<State
								state="unreviewed"
							/>{:else if q.isNew}New entry{:else}Edit{/if}
						{#if q.ownedByViewer}<span class="sub">
								your revision
							</span>{:else if q.reviewedByViewer}<span class="sub">you reviewed it</span>{/if}
					</td>
					<td data-label="Author"><a href="/u/{q.author.handle}">@{q.author.handle}</a></td>
					<td data-label="Filed" class="nowrap">{q.createdAt}</td>
					<td data-label="Checks" class="num">{q.flags ? counted(q.flags, 'flag') : 'clean'}</td>
					<td data-label="Approvals" class="num nowrap">
						{q.approvals} of {q.quorum}{#if q.objections}<span class="objected">
								, {counted(q.objections, 'objection')}
							</span>{/if}
					</td>
				</tr>
			{/each}
		</tbody>
	</table>
</div>

<style>
	.objected {
		color: var(--spot-text);
	}
</style>
