<script lang="ts">
	import SheetHead from '#lib/components/SheetHead.svelte';
	import State from '#lib/components/State.svelte';
	import { KIND_LABELS } from '#lib/entry.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head><title>Changes · {data.instance.name}</title></svelte:head>

<SheetHead title="Recent changes" summary="Every revision, newest first, whatever became of it." />

{#if data.changes.length}
	<div class="table-scroll changes">
		<table class="spec stack">
			<thead>
				<tr>
					<th scope="col">Date</th>
					<th scope="col">Entry</th>
					<th scope="col">Change</th>
					<th scope="col">Author</th>
					<th scope="col">State</th>
				</tr>
			</thead>
			<tbody>
				{#each data.changes as c (c.id)}
					<tr>
						<td class="nowrap">{c.date}</td>
						<td>
							<a class="row-link" href="/e/{c.slug}?rev={c.number}">{c.title}</a>
							<span class="sub">
								<span class="kind">{KIND_LABELS[c.kind].one}</span> · {c.space.name} · r{c.number}
							</span>
						</td>
						<td data-label="Change">
							{c.message} <a class="sub" href="/r/{c.id}">Review record</a>
						</td>
						<td data-label="Author"><a href="/u/{c.author}">@{c.author}</a></td>
						<td><State state={c.state} /></td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
{:else}
	<p class="empty">No change yet.</p>
{/if}

<style>
	.changes {
		margin-top: 2rem;
	}

	.empty {
		margin-top: 2rem;
		padding-block: 1.25rem;
		border-top: 1px solid var(--ink);
		color: var(--ink-2);
	}

	td .sub {
		display: block;
		margin-top: 0.15rem;
		font-size: var(--t-sm);
		color: var(--ink-3);
	}
</style>
