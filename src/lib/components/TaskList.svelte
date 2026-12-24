<script lang="ts">
	import { enhance } from '$app/forms';

	interface Task {
		id: number;
		done: boolean;
		doneOn: string | null;
		whoLabel: string;
		who: string;
		project: string | null;
		html: string;
		details: string;
		/** The ToDo page: the plan a task is in. */
		plan?: { slug: string; title: string };
	}

	interface Props {
		/** The plan every task is in, unless each task names its own. */
		plan?: string;
		tasks: Task[];
		/** Signed in, or local: ticking is possible. */
		canTick: boolean;
		/** Details folded under each task, rather than shown. */
		fold?: boolean;
		/** The viewer's handle: their tasks are marked. */
		me?: string | null;
		/** The project the list is read in: no need to name it on each task. */
		here?: string | null;
		/** Name each task's plan: in a list that mixes plans. */
		showPlan?: boolean;
	}

	let {
		plan,
		tasks,
		canTick,
		fold = false,
		me = null,
		here = null,
		showPlan = false
	}: Props = $props();

	// The tick shows at once; the server answer follows.
	let pending = $state<Record<string, boolean>>({});
	const key = (t: Task) => `${t.plan?.slug ?? plan}#${t.id}`;
	const isDone = (t: Task) => pending[key(t)] ?? t.done;
</script>

<ol class="tasks">
	{#each tasks as t (key(t))}
		{@const done = isDone(t)}
		<li class:done class:mine={!!me && t.who === me} id={plan ? `task-${t.id}` : undefined}>
			<form
				method="POST"
				action="?/task"
				use:enhance={() => {
					pending = { ...pending, [key(t)]: !done };
					return async ({ update }) => {
						await update({ reset: false });
						const { [key(t)]: _, ...rest } = pending;
						void _;
						pending = rest;
					};
				}}
			>
				<input type="hidden" name="plan" value={t.plan?.slug ?? plan} />
				<input type="hidden" name="task" value={t.id} />
				<input type="hidden" name="done" value={done ? '0' : '1'} />
				<button
					class="tick-no"
					aria-pressed={done}
					disabled={!canTick}
					title={canTick
						? done
							? 'Done. Click to reopen it.'
							: 'Tick it when it is done'
						: 'Signed-in people and their agents tick tasks'}
				>
					<svg class="mark" viewBox="0 0 16 16" aria-hidden="true">
						<rect class="box" x="1.5" y="1.5" width="13" height="13" /><path
							class="tick"
							d="M4.25 8.25l2.5 2.5 5-5.5"
						/>
					</svg>
					<span class="n">#{t.id}</span>
					<span class="visually-hidden">{done ? ', done: reopen' : ', tick as done'}</span>
				</button>
			</form>
			<div class="task-body">
				<p class="text">{@html t.html}</p>
				<p class="meta">
					{#if t.whoLabel}<span class="who" class:agent={t.who === 'agent'}>{t.whoLabel}</span>{/if}
					{#if t.project && t.project !== here}<a class="mono" href="/e/{t.project}">
							+{t.project}
						</a>{/if}
					{#if t.plan && showPlan}<a href="/e/{t.plan.slug}#task-{t.id}">{t.plan.title}</a>{/if}
					{#if done && t.doneOn}<span>done {t.doneOn}</span>{/if}
				</p>
				{#if t.details && !done}
					{#if fold}
						<details class="details">
							<summary>Details</summary>
							<div class="prose">{@html t.details}</div>
						</details>
					{:else}
						<div class="prose details">{@html t.details}</div>
					{/if}
				{/if}
			</div>
		</li>
	{/each}
</ol>

<style>
	.tasks {
		list-style: none;
		padding: 0;
		margin: 0.5rem 0 0;
	}

	.tasks li {
		display: grid;
		grid-template-columns: var(--gutter) minmax(0, 1fr);
		column-gap: var(--gap);
		padding-block: 0.8rem;
		border-top: 1px solid var(--rule-faint);
	}

	.tasks li:first-child {
		border-top: 0;
	}

	form {
		align-self: start;
	}

	.tick-no {
		display: flex;
		align-items: baseline;
		gap: 0.4rem;
		padding: 0.1rem 0;
		border: 0;
		background: none;
		color: var(--ink);
		font: 700 var(--t-base) / 1.5 var(--sans);
		font-variant-numeric: tabular-nums;
		cursor: pointer;
		white-space: nowrap;
	}

	.tick-no:disabled {
		cursor: default;
	}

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

	.tick-no:not(:disabled):hover .box,
	.done .box {
		stroke: var(--ink);
	}

	.done .tick {
		stroke-dashoffset: 0;
	}

	.done .n,
	.done .text {
		color: var(--ink-3);
	}

	.text {
		margin: 0;
		max-width: var(--measure);
	}

	.meta {
		display: flex;
		flex-wrap: wrap;
		gap: 0.1rem 0.9rem;
		margin: 0.15rem 0 0;
		font-size: var(--t-sm);
		color: var(--ink-3);
	}

	.meta:empty {
		display: none;
	}

	.who {
		font-size: var(--t-xs);
		font-weight: 700;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		font-variation-settings: 'wdth' 88;
		color: var(--ink-2);
	}

	/* The viewer's own gestures need their attention: vermilion, as any state that does. */
	.mine .who {
		color: var(--spot-text);
	}

	.details {
		margin-top: 0.5rem;
	}

	details.details summary {
		font-size: var(--t-sm);
		color: var(--ink-2);
		cursor: pointer;
	}

	details.details[open] summary {
		margin-bottom: 0.5rem;
	}

	@media (max-width: 44rem) {
		.tasks li {
			grid-template-columns: minmax(0, 1fr);
			row-gap: 0.2rem;
		}
	}
</style>
