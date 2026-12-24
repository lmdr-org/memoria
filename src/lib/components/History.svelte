<script lang="ts">
	import State from './State.svelte';
	import { formatDate, shortHash, type StateName } from '#lib/entry.ts';

	interface Row {
		id: number;
		number: number;
		status: StateName;
		message: string;
		hash: string;
		createdAt: Date;
		publishedAt: Date | null;
		author: { handle: string };
		reviewers: string[];
		/** Reviewed without a review: it only ticked tasks of a reviewed text. */
		ticks?: boolean;
	}

	let { slug, rows, current }: { slug: string; rows: Row[]; current: number } = $props();
</script>

<div class="table-scroll">
	<table class="spec stack">
		<thead>
			<tr>
				<th scope="col">Rev</th>
				<th scope="col">Date</th>
				<th scope="col">Change</th>
				<th scope="col">Author</th>
				<th scope="col">Reviewed by</th>
				<th scope="col">State</th>
				<th scope="col">SHA-256</th>
			</tr>
		</thead>
		<tbody>
			{#each rows as r (r.id)}
				<tr class:current={r.number === current}>
					<td>
						<a
							class="row-link"
							href="/e/{slug}?rev={r.number}"
							aria-current={r.number === current ? 'page' : undefined}
						>
							r{r.number}
						</a>{#if r.number === current}<span class="shown">shown</span>{/if}
					</td>
					<td data-label="Date" class="nowrap">{formatDate(r.publishedAt ?? r.createdAt)}</td>
					<td>{r.message} <a class="sub" href="/r/{r.id}">Review record</a></td>
					<td data-label="Author"><a href="/u/{r.author.handle}">@{r.author.handle}</a></td>
					<td data-label="Reviewed by">
						{#if r.reviewers.length}
							{#each r.reviewers as h, i (h)}{i ? ', ' : ''}<a href="/u/{h}">@{h}</a>{/each}
						{:else if r.ticks}<span class="muted">no new text</span>{:else}<span class="muted">
								none yet
							</span>{/if}
					</td>
					<td><State state={r.status} /></td>
					<td data-label="SHA-256" class="nowrap"><code class="hash">{shortHash(r.hash)}</code></td>
				</tr>
			{/each}
		</tbody>
	</table>
</div>

<style>
	.hash {
		background: none;
		padding: 0;
		font-size: 0.8125rem;
		color: var(--ink-2);
	}

	tr.current .row-link {
		text-decoration: none;
	}

	.shown {
		margin-left: 0.35rem;
		font-size: var(--t-xs);
		color: var(--ink-3);
	}

	td .sub {
		display: block;
		margin-top: 0.15rem;
		font-size: var(--t-sm);
		color: var(--ink-3);
	}
</style>
