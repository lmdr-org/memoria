<script lang="ts">
	import FirstSteps from '#lib/components/FirstSteps.svelte';
	import SheetHead from '#lib/components/SheetHead.svelte';
	import EntryTable from '#lib/components/EntryTable.svelte';
	import TagPicker from '#lib/components/TagPicker.svelte';
	import {
		KINDS,
		KIND_LABELS,
		LANG_NAMES,
		TRANSLATION_LANGS,
		cap,
		counted,
		type Kind,
		type Lang
	} from '#lib/entry.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const filtered = $derived(!!(data.q || data.tag || data.kind));
	// The most used tags stay in view; the rest are a search away.
	const TOP = 10;
	const topTags = $derived.by(() => {
		const top = data.tags.slice(0, TOP);
		const current = data.tags.find((t) => t.tag === data.tag);
		return current && !top.includes(current) ? [...top, current] : top;
	});
	const fr = TRANSLATION_LANGS[0];
	const langs: Lang[] = ['en', ...TRANSLATION_LANGS];

	function href(over: { q?: string; tag?: string; kind?: Kind | null }) {
		// A plain value built per call, not reactive state.
		// eslint-disable-next-line svelte/prefer-svelte-reactivity
		const p = new URLSearchParams();
		const q = over.q ?? data.q;
		const tag = over.tag ?? data.tag;
		const kind = over.kind === undefined ? data.kind : over.kind;
		if (q) p.set('q', q);
		if (kind) p.set('kind', kind);
		if (tag) p.set('tag', tag);
		const s = p.toString();
		return s ? `/?${s}` : '/';
	}

	// Choosing a language is remembered; the listing stays as it is.
	const langHref = (l: Lang) => {
		const base = href({});
		return `${base}${base.includes('?') ? '&' : '?'}lang=${l}`;
	};
</script>

{#snippet files(list: typeof data.problems)}
	<ul>
		{#each list as p (p.file)}
			<li>
				<code>{data.local?.dir}/{p.file}</code>
				{p.message}
				{#if p.details.length}
					<ul class="details">
						{#each p.details as d (d)}<li>{d}</li>{/each}
					</ul>
				{/if}
			</li>
		{/each}
	</ul>
{/snippet}

<svelte:head>
	<title>{data.q ? `${data.q} · ` : ''}{data.instance.name}</title>
	<meta name="description" content={data.instance.description} />
</svelte:head>

<SheetHead title="Library" summary={data.instance.description}>
	{#snippet side()}
		<dl class="access">
			<dt>Standards for a stack</dt>
			<dd><code>/standards.md?tags=</code></dd>
			<dt>Index for agents</dt>
			<dd><a href="/llms.txt"><code>/llms.txt</code></a></dd>
			<dt>MCP</dt>
			<dd><a href="/connect"><code>/mcp</code></a></dd>
		</dl>
	{/snippet}
</SheetHead>

{#if data.firstSteps && !filtered}<FirstSteps steps={data.firstSteps} />{/if}

<form class="search" role="search" method="GET" action="/">
	<label for="q" class="visually-hidden">Search the library</label>
	<input id="q" name="q" type="search" value={data.q} placeholder="Search the library" />
	{#if data.kind}<input type="hidden" name="kind" value={data.kind} />{/if}
	{#if data.tag}<input type="hidden" name="tag" value={data.tag} />{/if}
	<button class="button primary" type="submit">Search</button>
</form>

<nav class="kinds" aria-label="Filter by type">
	<a href={href({ kind: null })} aria-current={!data.kind ? 'true' : undefined}>
		All<span class="n">{data.total}</span>
	</a>
	{#each KINDS as k (k)}
		<a href={href({ kind: k })} aria-current={data.kind === k ? 'true' : undefined}>
			{KIND_LABELS[k].many}<span class="n">{data.byKind[k]}</span>
		</a>
	{/each}
</nav>

<div class="filters">
	{#if data.spaces.length > 1}
		<nav class="spaces" aria-label="Spaces">
			<span class="label">Spaces</span>
			{#each data.spaces as s (s.slug)}
				<a href="/s/{s.slug}">{s.name}<span class="n">{s.entries}</span></a>
			{/each}
		</nav>
	{/if}
	{#if data.tags.length}
		<div class="tags">
			<span class="label" id="tags-label">Tags</span>
			{#if data.tags.length > TOP}
				<TagPicker
					tags={data.tags}
					hrefFor={(tag) => href({ tag })}
					keep={{ q: data.q, kind: data.kind }}
				/>
			{/if}
			<nav aria-labelledby="tags-label">
				{#each topTags as t (t.tag)}
					<a
						href={href({ tag: data.tag === t.tag ? '' : t.tag })}
						aria-current={data.tag === t.tag ? 'true' : undefined}
						title={data.tag === t.tag ? 'Remove this filter' : undefined}
					>
						{t.tag}<span class="n">{t.n}</span>
					</a>
				{/each}
			</nav>
		</div>
	{/if}
	{#if data.translated[fr]}
		<nav class="langs" aria-label="Reading language">
			<span class="label">Read in</span>
			{#each langs as l (l)}
				<a
					href={langHref(l)}
					hreflang={l}
					lang={l}
					aria-current={data.lang === l ? 'true' : undefined}
				>
					{LANG_NAMES[l].native}
				</a>
			{/each}
			<span class="muted coverage">
				{data.translated[fr]} of {data.translated.of} articles and datasheets in {LANG_NAMES[fr]
					.english}
			</span>
		</nav>
	{/if}
</div>

{#if data.problems.length && data.local}
	<section class="problems" aria-labelledby="problems-h">
		<h2 id="problems-h">
			{cap(counted(data.problems.length, 'file'))} in {data.local.dir}/ did not load
		</h2>
		<p>
			Nobody is served {data.problems.length === 1 ? 'it' : 'them'}, people or agents, until fixed.
		</p>
		{@render files(data.problems)}
	</section>
{/if}

{#if data.warnings.length && data.local}
	<section class="problems warnings" aria-labelledby="warnings-h">
		<h2 id="warnings-h">
			{cap(counted(data.warnings.length, 'file'))} in {data.local.dir}/ that other tools cannot read
		</h2>
		<p>
			Memoria serves {data.warnings.length === 1 ? 'it' : 'them'}. GitHub, GitLab and editors read
			the front matter as YAML, and refuse this:
		</p>
		{@render files(data.warnings)}
	</section>
{/if}

<section class="listing" aria-labelledby="listing-h">
	<div class="listing-head">
		<h2 id="listing-h">
			{#if filtered}
				{cap(counted(data.rows.length, 'entry', 'entries'))}{#if data.q}
					for “{data.q}”{/if}{#if data.tag}
					tagged {data.tag}{/if}
			{:else}
				{data.local ? 'Entries' : 'Latest changes first'}
			{/if}
		</h2>
		{#if filtered}<p class="muted"><a href="/">Show everything</a></p>{/if}
	</div>

	{#if data.rows.length}
		<EntryTable rows={data.rows} local={!!data.local} />
	{:else if filtered}
		<div class="empty">
			{#if data.demo}
				<p>Nothing matches.</p>
			{:else}
				<p>
					Nothing matches. If you know the answer, write it down so the next person, or agent, does
					not have to look for it.
				</p>
				<p class="actions">
					<a
						class="button primary"
						href="/propose{data.q ? `?title=${encodeURIComponent(data.q)}` : ''}"
					>
						Propose an entry
					</a>
				</p>
			{/if}
		</div>
	{:else if data.local}
		<div class="empty">
			<p>
				No entries yet. Each one is a Memoria Markdown file in <code>{data.local.dir}/</code>: write
				the first here, or add files there and they appear.
			</p>
			<p class="actions">
				<a class="button primary" href="/propose">Write the first entry</a>
				<a href="/about#markdown">The file format</a>
			</p>
		</div>
	{:else}
		<div class="empty">
			<p>
				The library is empty. Start with what every project here should follow: a standard. Then the
				recipes people keep asking for, and the skills your agents need.
			</p>
			<p class="actions">
				<a class="button primary" href="/propose?kind=standard">Write the first standard</a>
			</p>
		</div>
	{/if}
</section>

<style>
	.access {
		display: grid;
		grid-template-columns: max-content max-content;
		justify-content: end;
		gap: 0.35rem 1rem;
		margin-top: 0.25rem;
		font-size: var(--t-sm);
		text-align: left;
	}

	.access dt {
		color: var(--ink-3);
	}

	.access code {
		background: none;
		padding: 0;
	}

	.search {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		gap: 0.5rem;
		margin-top: 2rem;
		max-width: 52rem;
	}

	.search input {
		min-height: 3rem;
		font-size: var(--t-body);
		border-color: var(--ink);
	}

	.search .button {
		min-height: 3rem;
		padding-inline: 1.5rem;
	}

	.kinds {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 2rem;
		margin-top: 1.75rem;
		border-bottom: 1px solid var(--rule);
	}

	.kinds a {
		padding-block: 0.4rem 0.55rem;
		margin-bottom: -1px;
		font-weight: 600;
		color: var(--ink-2);
		text-decoration: none;
		border-bottom: 2px solid transparent;
	}

	.kinds a:hover {
		color: var(--ink);
	}

	.kinds a[aria-current] {
		color: var(--ink);
		border-bottom-color: var(--ink);
	}

	.filters {
		display: grid;
		gap: 0.6rem;
		margin-top: 1rem;
	}

	.spaces,
	.tags,
	.tags nav,
	.langs {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.25rem 1.25rem;
		font-size: var(--t-sm);
	}

	.tags {
		align-items: center;
	}

	.coverage {
		margin-left: 0.5rem;
	}

	.label {
		min-width: 4rem;
		color: var(--ink-3);
	}

	.spaces a,
	.tags a,
	.langs a {
		color: var(--ink-2);
		text-decoration: none;
		padding-block: 0.15rem;
		border-bottom: 1px solid transparent;
	}

	.spaces a:hover,
	.tags a:hover,
	.langs a:hover {
		color: var(--ink);
	}

	.tags a[aria-current],
	.langs a[aria-current] {
		color: var(--ink);
		font-weight: 650;
		border-bottom-color: var(--ink);
	}

	.n {
		margin-left: 0.3rem;
		color: var(--ink-3);
		font-variant-numeric: tabular-nums;
		font-weight: 400;
	}

	.listing {
		margin-top: 2.5rem;
	}

	.listing-head {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: space-between;
		gap: 0.25rem 2rem;
		padding-bottom: 0.75rem;
	}

	.listing-head h2 {
		font-size: var(--t-lg);
	}

	.listing-head p {
		font-size: var(--t-sm);
	}

	.empty {
		padding-block: 2rem;
		border-top: 1px solid var(--ink);
		border-bottom: 1px solid var(--rule);
		max-width: var(--measure);
	}

	.empty .actions {
		margin-top: 1.25rem;
	}

	@media (max-width: 44rem) {
		.access {
			justify-content: start;
		}
	}

	.problems {
		margin-top: 1.5rem;
		padding-block: 1rem;
		border-top: 2px solid var(--spot);
		border-bottom: 1px solid var(--rule);
		font-size: var(--t-sm);
		color: var(--ink-2);
	}

	/* Served all the same: the rule stays ink. */
	.problems.warnings {
		border-top: 1px solid var(--ink);
	}

	.problems h2 {
		font-size: var(--t-base);
		color: var(--ink);
	}

	.problems > p {
		margin-top: 0.25rem;
	}

	.problems > ul {
		display: grid;
		gap: 0.6rem;
		margin-top: 0.85rem;
		padding: 0;
		list-style: none;
	}

	.problems code {
		color: var(--ink);
		font-weight: 600;
	}

	.problems .details {
		margin-top: 0.3rem;
		padding-left: 1.25rem;
		list-style: square;
		color: var(--ink-3);
	}
</style>
