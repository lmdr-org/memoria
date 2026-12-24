<script lang="ts">
	import SheetHead from '#lib/components/SheetHead.svelte';
	import { ABOUT_LABELS, counted, langAttr } from '#lib/entry.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	type Members = (typeof data.projects)[number]['members'];

	// What people open first: the articles, then the features and domains.
	const groups = (members: Members) =>
		[
			{ label: 'Articles', list: members.filter((m) => m.kind === 'article') },
			{
				label: ABOUT_LABELS.feature.many,
				list: members.filter((m) => m.kind === 'datasheet' && m.about !== 'domain')
			},
			{
				label: ABOUT_LABELS.domain.many,
				list: members.filter((m) => m.kind === 'datasheet' && m.about === 'domain')
			}
		].filter((g) => g.list.length);

	const others = (members: Members) =>
		(['standard', 'recipe', 'skill'] as const)
			.map((k) => [k, members.filter((m) => m.kind === k).length] as const)
			.filter(([, n]) => n)
			.map(([k, n]) => counted(n, k));
</script>

<svelte:head><title>Projects · {data.instance.name}</title></svelte:head>

<SheetHead
	title="Projects"
	summary="Every project, what it is for and what it is made of. Its articles explain it to people; each feature says how it works and where its code lives, so it can be reused rather than written again."
>
	{#snippet side()}
		<dl class="access">
			<dt>For agents</dt>
			<dd><a href="/map.md"><code>map</code></a></dd>
			<dt>One project</dt>
			<dd><code>context</code></dd>
		</dl>
	{/snippet}
</SheetHead>

{#if data.projects.length}
	<ol class="projects">
		{#each data.projects as p (p.slug)}
			<li class="project">
				<div class="about">
					<h2 lang={langAttr(p.lang)}><a href="/e/{p.slug}">{p.title}</a></h2>
					<p class="slug mono">{p.slug}</p>
					<p class="summary" lang={langAttr(p.lang)}>{p.summary}</p>
					{#if p.stack}<p class="stack">{p.stack}</p>{/if}
				</div>
				<div class="parts">
					{#each groups(p.members) as g (g.label)}
						<h3>{g.label}</h3>
						<ul>
							{#each g.list as m (m.slug)}
								<li lang={langAttr(m.lang)}>
									<a href="/e/{m.slug}">{m.title}</a> <span>{m.summary}</span>
								</li>
							{/each}
						</ul>
					{/each}
					{#if others(p.members).length}
						<p class="others">
							Also {others(p.members).join(', ')}, listed on
							<a href="/e/{p.slug}#members">its datasheet</a>.
						</p>
					{:else if !p.members.length}
						<p class="others">Nothing belongs to it yet.</p>
					{/if}
				</div>
			</li>
		{/each}
	</ol>
{:else}
	<div class="empty">
		<p>
			No project has a datasheet yet. Write one: what the project is for, how it is built, where its
			code lives. Its features follow, one datasheet each.
		</p>
		<p><a class="button primary" href="/propose?kind=datasheet">Write a project datasheet</a></p>
	</div>
{/if}

{#if data.loose.length}
	<section class="loose" aria-labelledby="loose-h">
		<h2 id="loose-h">Across projects</h2>
		<ul>
			{#each data.loose as m (m.slug)}
				<li lang={langAttr(m.lang)}>
					<a href="/e/{m.slug}">{m.title}</a>
					<span class="kind">{m.about ? ABOUT_LABELS[m.about].one : 'Datasheet'}</span>
					<span>{m.summary}</span>
				</li>
			{/each}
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
	}

	.access dt {
		color: var(--ink-3);
	}

	.projects {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.project {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr);
		gap: 1.5rem 3rem;
		padding-block: 1.75rem;
		border-bottom: 1px solid var(--rule);
	}

	h2 {
		font-size: var(--t-lg);
		line-height: 1.2;
	}

	h2 a {
		text-decoration: none;
	}

	h2 a:hover {
		text-decoration: underline;
		text-decoration-color: var(--spot);
	}

	.slug {
		margin-top: 0.2rem;
		font-size: 0.75rem;
		color: var(--ink-3);
	}

	.summary {
		margin-top: 0.75rem;
		color: var(--ink-2);
	}

	.stack {
		margin-top: 0.75rem;
		font-size: var(--t-sm);
		color: var(--ink-3);
	}

	.parts h3 {
		font-size: var(--t-xs);
		font-weight: 650;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--ink-3);
	}

	.parts h3 + ul {
		margin-top: 0.4rem;
	}

	.parts ul + h3 {
		margin-top: 1.25rem;
	}

	.parts ul,
	.loose ul {
		display: grid;
		gap: 0.5rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.parts li a,
	.loose li a {
		font-weight: 600;
	}

	.parts li span,
	.loose li span:last-child {
		display: block;
		font-size: var(--t-sm);
		color: var(--ink-2);
	}

	.others {
		margin-top: 1rem;
		font-size: var(--t-sm);
		color: var(--ink-3);
	}

	.loose {
		margin-top: 3rem;
	}

	.loose h2 {
		padding-bottom: 0.75rem;
		border-bottom: 1px solid var(--ink);
		margin-bottom: 1rem;
	}

	.loose .kind {
		margin-left: 0.5rem;
		font-size: var(--t-xs);
		font-weight: 650;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--ink-3);
	}

	.empty {
		margin-top: 2rem;
		padding-block: 2rem;
		border-top: 1px solid var(--ink);
		border-bottom: 1px solid var(--rule);
		max-width: var(--measure);
	}

	.empty p + p {
		margin-top: 1.25rem;
	}

	@media (max-width: 52rem) {
		.project {
			grid-template-columns: minmax(0, 1fr);
		}

		.access {
			justify-content: start;
		}
	}
</style>
