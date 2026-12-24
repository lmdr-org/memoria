<script lang="ts">
	import { onMount } from 'svelte';

	interface Props {
		section: string;
		intro: string;
		items: string[];
		outro: string;
		/** Marks are kept per revision: a new revision starts clean. */
		storageKey: string;
	}

	let { section, intro, items, outro, storageKey }: Props = $props();

	let done = $state<number[]>([]);
	let ready = $state(false);

	onMount(() => {
		try {
			const saved = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
			if (Array.isArray(saved)) done = saved.filter((n) => Number.isInteger(n) && n < items.length);
		} catch {
			/* storage unavailable: marks simply do not persist */
		}
		ready = true;
	});

	function save() {
		try {
			if (done.length) localStorage.setItem(storageKey, JSON.stringify(done));
			else localStorage.removeItem(storageKey);
		} catch {
			/* ignore */
		}
	}

	function toggle(i: number) {
		done = done.includes(i) ? done.filter((n) => n !== i) : [...done, i].sort((a, b) => a - b);
		save();
	}

	function clear() {
		done = [];
		save();
	}

	const label = (i: number) => `${section}.${i + 1}`;

	function ranges(list: number[]) {
		const out: string[] = [];
		for (let k = 0; k < list.length; k++) {
			let j = k;
			while (j + 1 < list.length && list[j + 1] === list[j] + 1) j++;
			out.push(j > k ? `${label(list[k])}–${label(list[j])}` : label(list[k]));
			k = j;
		}
		return out.join(', ');
	}

	const next = $derived(items.findIndex((_, i) => !done.includes(i)));
</script>

{#if intro}<div class="prose">{@html intro}</div>{/if}

{#if items.length}
	{#if ready && !done.length}
		<p class="hint">Mark each step as you run it: the page remembers where you stopped.</p>
	{/if}
	{#if ready && done.length}
		<p class="resume" role="status">
			{#if next === -1}
				All {items.length} steps marked as run.
			{:else}
				Marked as run: {ranges(done)}. You stopped at
				<a href="#step-{label(next)}">{label(next)}</a>.
			{/if}
			<button type="button" class="linkish" onclick={clear}>Clear marks</button>
		</p>
	{/if}

	<ol class="steps">
		{#each items as html, i (i)}
			{@const isDone = done.includes(i)}
			<li id="step-{label(i)}" class:done={isDone}>
				<button
					type="button"
					class="step-no"
					aria-pressed={isDone}
					title={isDone ? 'Marked as run. Click to unmark.' : 'Mark this step as run'}
					onclick={() => toggle(i)}
				>
					<svg class="mark" viewBox="0 0 16 16" aria-hidden="true"
						><rect class="box" x="1.5" y="1.5" width="13" height="13" /><path
							class="tick"
							d="M4.25 8.25l2.5 2.5 5-5.5"
						/></svg
					>
					<span class="n">{label(i)}</span>
					<span class="visually-hidden">{isDone ? ', marked as run' : ', mark as run'}</span>
				</button>
				<div class="step-body prose">{@html html}</div>
			</li>
		{/each}
	</ol>
{/if}

{#if outro}<div class="prose outro">{@html outro}</div>{/if}

<style>
	.hint {
		grid-column: 2;
		margin-top: 0.25rem;
		font-size: var(--t-sm);
		color: var(--ink-3);
	}

	.resume {
		grid-column: 1 / -1;
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 1rem;
		align-items: baseline;
		margin: 1rem 0 0;
		padding-block: 0.6rem;
		border-top: 1px solid var(--rule);
		border-bottom: 1px solid var(--rule);
		font-size: var(--t-sm);
		color: var(--ink-2);
	}

	.steps {
		grid-column: 1 / -1;
		list-style: none;
		padding: 0;
		margin-top: 0.75rem;
	}

	.steps li {
		display: grid;
		grid-template-columns: var(--gutter) minmax(0, 1fr);
		column-gap: var(--gap);
		padding-block: 1.1rem;
		border-top: 1px solid var(--rule-faint);
		scroll-margin-top: 1.5rem;
	}

	.steps li:first-child {
		border-top: 0;
		padding-top: 0.5rem;
	}

	.step-no {
		position: relative;
		display: flex;
		align-items: baseline;
		gap: 0.4rem;
		align-self: start;
		justify-self: start;
		padding: 0.15rem 0;
		border: 0;
		background: none;
		color: var(--ink);
		font: 700 var(--t-body) / 1.6 var(--sans);
		font-variant-numeric: tabular-nums;
		cursor: pointer;
		white-space: nowrap;
	}

	/* A hairline box beside each number: the tick draws into it. */
	.mark {
		width: 1rem;
		height: 1rem;
		align-self: center;
		flex: none;
		fill: none;
	}

	.box {
		stroke: var(--ink-3);
		stroke-width: 1.25;
		transition: stroke 150ms ease-out;
	}

	.tick {
		stroke: var(--ink);
		stroke-width: 2;
		stroke-linecap: square;
		stroke-dasharray: 14;
		stroke-dashoffset: 14;
		transition: stroke-dashoffset 150ms cubic-bezier(0.16, 1, 0.3, 1);
	}

	.step-no:hover .box {
		stroke: var(--ink);
	}

	.done .box {
		stroke: var(--ink);
	}

	.done .tick {
		stroke-dashoffset: 0;
	}

	.done .step-no .n {
		color: var(--ink-3);
	}

	.step-body {
		min-width: 0;
	}

	.step-body :global(> :first-child) {
		margin-top: 0;
	}

	.outro {
		margin-top: 1rem;
	}

	@media (max-width: 44rem) {
		.steps li {
			grid-template-columns: minmax(0, 1fr);
			row-gap: 0.25rem;
		}
	}
</style>
