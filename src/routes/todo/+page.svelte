<script lang="ts">
	import { page } from '$app/state';
	import SheetHead from '#lib/components/SheetHead.svelte';
	import TaskList from '#lib/components/TaskList.svelte';
	import { copyable } from '#lib/copy.ts';
	import { STAGE_LABELS, counted } from '#lib/entry.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const canTick = $derived(!!data.user || !!data.local);
	// The same filters, with one of them changed.
	const href = (key: 'who' | 'project', value: string | null) => {
		// A plain value built per call, not reactive state.
		// eslint-disable-next-line svelte/prefer-svelte-reactivity
		const p = new URLSearchParams(page.url.search);
		if (value) p.set(key, value);
		else p.delete(key);
		const q = p.toString();
		return q ? `?${q}` : '/todo';
	};
	const whos = $derived([
		{ value: '', label: 'Everyone' },
		...(data.me ? [{ value: 'me', label: 'Mine' }] : []),
		{ value: 'agent', label: 'Agents' },
		{ value: 'nobody', label: 'Nobody yet' },
		...data.people.filter((h) => h !== data.me).map((h) => ({ value: h, label: `@${h}` }))
	]);
</script>

<svelte:head><title>ToDo · {data.instance.name}</title></svelte:head>

<SheetHead
	title="ToDo"
	summary="What is left to do in every project: the open tasks of active and planned plans. A tick here reaches agents at once; a person's task carries the commands to run."
>
	{#snippet side()}
		<dl class="access">
			<dt>For agents</dt>
			<dd><code>todo</code>, <code>task</code></dd>
			<dt>Plain HTTP</dt>
			<dd><a href="/todo.md">todo.md</a></dd>
		</dl>
	{/snippet}
</SheetHead>

<nav class="filters" aria-label="Filter tasks">
	<div class="who">
		<span class="label">Who</span>
		{#each whos as w (w.value)}
			<a
				href={href('who', w.value || null)}
				aria-current={data.who === w.value ? 'true' : undefined}
			>
				{w.label}
			</a>
		{/each}
	</div>
	{#if data.projects.length > 1}
		<form method="GET" class="project">
			{#if data.who}<input type="hidden" name="who" value={data.who} />{/if}
			<label class="label" for="project">Project</label>
			<select
				id="project"
				name="project"
				value={data.project ?? ''}
				onchange={(e) => (e.currentTarget.form as HTMLFormElement).requestSubmit()}
			>
				<option value="">All projects</option>
				{#each data.projects as p (p.slug)}<option value={p.slug}>{p.title}</option>{/each}
			</select>
			<noscript><button class="button">Show</button></noscript>
		</form>
	{/if}
</nav>

{#if form?.taskError}<p class="flash error" role="alert">{form.taskError}</p>{/if}

<p class="count">
	{data.open ? `${counted(data.open, 'open task')}.` : 'Nothing open here.'}
	{#if !data.open && !data.demo}<a href="/propose?kind=plan">Start a plan</a> for the next version or
		workstream of a project.{/if}
</p>

<div {@attach copyable}>
	{#each data.groups as g (g.slug)}
		<section class="project-group" aria-labelledby="p-{g.slug || 'none'}">
			<h2 id="p-{g.slug || 'none'}">
				{#if g.slug}<a href="/e/{g.slug}">{g.title}</a>{:else}{g.title}{/if}
			</h2>
			{#each g.plans as pl (pl.slug)}
				<div class="plan">
					<h3>
						<a href="/e/{pl.slug}">{pl.title}</a>
						<span class="plan-meta">
							{#if pl.target}<span class="mono">{pl.target}</span>{/if}
							{#if pl.stage}<span class="stage">{STAGE_LABELS[pl.stage].one}</span>{/if}
							<span>{pl.done} of {pl.total} done</span>
							{#if pl.unreviewed}<span class="stage alert">Not reviewed</span>{/if}
						</span>
					</h3>
					<TaskList tasks={pl.tasks} plan={pl.slug} {canTick} fold me={data.me} here={g.slug} />
				</div>
			{/each}
		</section>
	{/each}
</div>

{#if data.done.length}
	<section class="done-lately" aria-labelledby="done-h">
		<h2 id="done-h">Done in the last {data.recentDays} days</h2>
		<TaskList tasks={data.done} {canTick} me={data.me} showPlan />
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
	}

	.access dt {
		color: var(--ink-3);
	}

	.filters {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem 2.5rem;
		align-items: baseline;
		padding-block: 0.9rem;
		border-bottom: 1px solid var(--rule);
	}

	.who {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem 1rem;
		align-items: baseline;
		font-size: var(--t-sm);
	}

	.who a {
		color: var(--ink-2);
		text-decoration: none;
	}

	.who a[aria-current] {
		color: var(--ink);
		font-weight: 650;
		text-decoration: underline;
		text-decoration-color: var(--spot);
		text-underline-offset: 0.3em;
	}

	.label {
		font-size: var(--t-xs);
		font-weight: 650;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		font-variation-settings: 'wdth' 88;
		color: var(--ink-3);
	}

	.project {
		display: flex;
		gap: 0.75rem;
		align-items: baseline;
	}

	.project select {
		max-width: 16rem;
	}

	.count {
		margin-top: 1.25rem;
		color: var(--ink-2);
	}

	.project-group {
		margin-top: 2.25rem;
	}

	.project-group h2,
	.done-lately h2 {
		font-size: var(--t-lg);
		padding-bottom: 0.6rem;
		border-bottom: 1px solid var(--ink);
	}

	.project-group h2 a {
		text-decoration: none;
	}

	.project-group h2 a:hover {
		text-decoration: underline;
		text-decoration-color: var(--spot);
	}

	.plan {
		margin-top: 1.25rem;
	}

	.plan h3 {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 1rem;
		align-items: baseline;
		font-size: var(--t-base);
		font-weight: 650;
	}

	.plan-meta {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 0.9rem;
		font-size: var(--t-sm);
		font-weight: 400;
		color: var(--ink-3);
	}

	.stage {
		font-size: var(--t-xs);
		font-weight: 700;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		font-variation-settings: 'wdth' 88;
		color: var(--ink);
	}

	.stage.alert {
		color: var(--spot-text);
	}

	.done-lately {
		margin-top: 4rem;
	}
</style>
