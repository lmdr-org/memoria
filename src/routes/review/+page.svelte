<script lang="ts">
	import { enhance } from '$app/forms';
	import SheetHead from '#lib/components/SheetHead.svelte';
	import QueueTable from '#lib/components/QueueTable.svelte';
	import { cap, counted } from '#lib/entry.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head><title>Review · {data.instance.name}</title></svelte:head>

<SheetHead
	title="Review"
	summary="Proposals waiting for approval, and recipes already live for people but not reviewed yet. Agents get none of them until they are approved."
/>

{#if form?.error}<p class="flash error" role="alert">{form.error}</p>{/if}
{#if form && 'done' in form && form.done}<p class="flash ok" role="status">{form.done}</p>{/if}

{#if data.signedIn}
	<section class="queue" aria-labelledby="mine-h">
		<h2 id="mine-h">{cap(counted(data.mine.length, 'revision'))} for you to decide</h2>
		{#if data.mine.length}
			<QueueTable rows={data.mine} />
		{:else}
			<p class="empty">
				Nothing waits for your decision. Standards and skills go to the owners of their space;
				recipes to reviewers.
			</p>
		{/if}
	</section>
{/if}

<section class="queue" aria-labelledby="others-h">
	<h2 id="others-h">
		{data.signedIn
			? 'Everything else in review'
			: `${cap(counted(data.others.length, 'revision'))} in review`}
	</h2>
	{#if data.others.length}
		<QueueTable rows={data.others} />
	{:else}
		<p class="empty">Nothing else is waiting.</p>
	{/if}
</section>

{#if data.reports}
	<section class="queue" aria-labelledby="reports-h">
		<h2 id="reports-h">{cap(counted(data.reports.length, 'open report'))}</h2>
		{#if data.reports.length}
			<ol class="reports">
				{#each data.reports as rep (rep.id)}
					<li>
						<p class="who">
							<a href="/e/{rep.slug}" class="mono">{rep.slug}</a>
							<span class="muted"
								>reported by <a href="/u/{rep.reporter}">@{rep.reporter}</a> on {rep.date}</span
							>
						</p>
						<p>{rep.reason}</p>
						<form method="POST" action="?/resolve" use:enhance class="actions">
							<input type="hidden" name="id" value={rep.id} />
							<button class="button" name="resolution" value="dismissed">Dismiss</button>
							<button class="button danger" name="resolution" value="upheld">Uphold</button>
						</form>
					</li>
				{/each}
			</ol>
		{:else}
			<p class="empty">No open report.</p>
		{/if}
	</section>
{/if}

<style>
	.queue {
		margin-top: 2.5rem;
	}

	.queue h2 {
		font-size: var(--t-lg);
		padding-bottom: 0.75rem;
	}

	.empty {
		padding-block: 1.25rem;
		border-top: 1px solid var(--ink);
		color: var(--ink-2);
	}

	.reports {
		list-style: none;
		padding: 0;
		border-top: 1px solid var(--ink);
		max-width: var(--measure);
	}

	.reports li {
		padding-block: 1rem;
		border-bottom: 1px solid var(--rule);
		display: grid;
		gap: 0.5rem;
	}

	.who {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 0.75rem;
		font-size: var(--t-sm);
	}

	.who .mono {
		font-size: 0.8125rem;
	}
</style>
