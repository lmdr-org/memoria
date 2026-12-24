<script lang="ts">
	import { enhance } from '$app/forms';
	import Findings from './Findings.svelte';
	import ArticleEditor from './ArticleEditor.svelte';
	import {
		LANG_NAMES,
		type DocSection,
		type Finding,
		type Kind,
		type Term,
		type TranslationLang
	} from '#lib/entry.ts';

	interface Values {
		base: string;
		title: string;
		summary: string;
		body: string;
		facts: string;
		codeMap: { path: string; note: string }[];
		glossary: { term: string; definition: string }[];
		sections: { title: string; body: string }[];
		message: string;
	}

	interface Result {
		values?: Values;
		issues?: Record<string, string>;
		findings?: Finding[];
		error?: string;
	}

	interface Props {
		initial: Values;
		result: Result | null | undefined;
		kind: Kind;
		lang: TranslationLang;
		slug: string;
		/** The English text, shown beside each field. */
		original: {
			title: string;
			summary: string;
			body: string;
			facts: string[];
			glossary: Term[];
			sections: DocSection[];
		};
		/** Whether saving makes it live for people at once. */
		immediate: boolean;
		labels: Record<string, string>;
		/** Local mode: saving writes a file in this folder; git does the rest. */
		local?: { dir: string } | null;
		/** Entries an article can [[link]] to. */
		linkables?: { slug: string; title: string }[];
	}

	let {
		initial,
		result,
		kind,
		lang,
		slug,
		original,
		immediate,
		labels,
		local = null,
		linkables = []
	}: Props = $props();

	// The form owns its values once it is on screen; a round-trip without
	// JavaScript re-renders the page with the values it received.
	// svelte-ignore state_referenced_locally
	const start = result?.values ?? initial;
	let title = $state(start.title);
	let summary = $state(start.summary);
	let body = $state(start.body);
	let facts = $state(start.facts);
	let codeMap = $state(start.codeMap);
	let glossary = $state(start.glossary);
	let docs = $state(start.sections);
	let message = $state(start.message);
	let busy = $state(false);

	const into = $derived(LANG_NAMES[lang].english);
	const issues = $derived(result?.issues ?? {});
	const err = (key: string) => issues[key];
	const rowErr = (prefix: string, i: number) =>
		Object.entries(issues).find(
			([k]) => k === `${prefix}.${i}` || k.startsWith(`${prefix}.${i}.`)
		)?.[1];

	// Sections are numbered as on the sheet the translation is read in.
	const nums = $derived.by(() => {
		const list = kind === 'article' ? ['text'] : ['facts', 'code', 'glossary', 'docs'];
		const shown = list.filter(
			(id) =>
				(id !== 'code' || codeMap.length) &&
				(id !== 'glossary' || glossary.length) &&
				(id !== 'docs' || docs.length)
		);
		return Object.fromEntries(shown.map((id, i) => [id, String(i + 1)]));
	});

	const submitting = () => {
		busy = true;
		return async ({ update }: { update: (o?: { reset?: boolean }) => Promise<void> }) => {
			await update({ reset: false });
			busy = false;
		};
	};
</script>

{#if result?.error}<p class="flash error" role="alert">{result.error}</p>{/if}

<form
	method="POST"
	class="sheet"
	class:wide={kind === 'article'}
	use:enhance={submitting}
	novalidate
>
	<input type="hidden" name="base" value={start.base} />
	<div class="body">
		<section class="part-section" aria-labelledby="t-head">
			<h2 id="t-head"><span class="num"></span><span>Title and summary</span></h2>
			<div class="field">
				<label for="title">Title</label>
				<p class="original" id="title-en" lang="en">{original.title}</p>
				<input
					id="title"
					name="title"
					{lang}
					bind:value={title}
					maxlength="125"
					aria-describedby="title-en{err('title') ? ' title-err' : ''}"
					aria-invalid={err('title') ? 'true' : undefined}
				/>
				{#if err('title')}<p class="error" id="title-err">{err('title')}</p>{/if}
			</div>
			<div class="field">
				<label for="summary">Summary</label>
				<p class="original" id="summary-en" lang="en">{original.summary}</p>
				<textarea
					id="summary"
					name="summary"
					class="prose-input"
					{lang}
					rows="2"
					maxlength="350"
					bind:value={summary}
					aria-describedby="summary-en{err('summary') ? ' summary-err' : ''}"
					aria-invalid={err('summary') ? 'true' : undefined}></textarea>
				{#if err('summary')}<p class="error" id="summary-err">{err('summary')}</p>{/if}
			</div>
		</section>

		{#if kind === 'article'}
			<section class="part-section" aria-labelledby="t-text">
				<h2 id="t-text">
					<span class="num">{nums.text}</span><span id="t-text-label">Text</span>
				</h2>
				<p class="hint" id="text-hint">
					Keep its <code>##</code> headings: each one is a numbered section, as in the English. Code
					blocks, commands, diagrams and <code>[[links]]</code> stay as they are.
				</p>
				<details class="english">
					<summary>The English text</summary>
					<pre lang="en">{original.body}</pre>
				</details>
				{#if err('body')}<p class="error" id="text-err">{err('body')}</p>{/if}
				<ArticleEditor
					bind:value={body}
					name="body"
					id="body"
					labelledby="t-text-label"
					describedby="text-hint{err('body') ? ' text-err' : ''}"
					invalid={!!err('body')}
					{linkables}
				/>
			</section>
		{:else}
			<section class="part-section" aria-labelledby="t-facts">
				<h2 id="t-facts">
					<span class="num">{nums.facts}</span><label for="facts">Key facts</label>
				</h2>
				<p class="hint" id="facts-hint">One per line, in the order of the English.</p>
				<ul class="original facts" lang="en">
					{#each original.facts as f, i (i)}<li>{f}</li>{/each}
				</ul>
				<textarea
					id="facts"
					name="facts"
					class="prose-input"
					{lang}
					rows="6"
					bind:value={facts}
					aria-describedby="facts-hint"
					aria-invalid={err('facts') || rowErr('facts', 0) ? 'true' : undefined}></textarea>
				{#if err('facts') || rowErr('facts', 0)}<p class="error">
						{err('facts') ?? rowErr('facts', 0)}
					</p>{/if}
			</section>

			{#if codeMap.length}
				<section class="part-section" aria-labelledby="t-code">
					<h2 id="t-code"><span class="num">{nums.code}</span><span>Code map</span></h2>
					<p class="hint">The paths stay; say what each one holds.</p>
					<div class="rows">
						{#each codeMap as row, i (row.path)}
							<div class="code-row">
								<input type="hidden" name="code.{i}.path" value={row.path} />
								<code id="code-{i}-path">{row.path}</code>
								<input
									name="code.{i}.note"
									{lang}
									bind:value={row.note}
									aria-labelledby="code-{i}-path"
								/>
								{#if rowErr('codeMap', i)}<p class="error">{rowErr('codeMap', i)}</p>{/if}
							</div>
						{/each}
					</div>
				</section>
			{/if}

			{#if glossary.length}
				<section class="part-section" aria-labelledby="t-glossary">
					<h2 id="t-glossary"><span class="num">{nums.glossary}</span><span>Glossary</span></h2>
					<p class="hint">
						Translate a term only where people say it in {into}; many stay as they are.
					</p>
					{#each glossary as row, i (i)}
						<fieldset class="term-row">
							<legend class="original" lang="en">
								<strong>{original.glossary[i]?.term}</strong>
								{original.glossary[i]?.definition}
							</legend>
							<input name="term.{i}.term" {lang} bind:value={row.term} aria-label="Term {i + 1}" />
							<input
								name="term.{i}.definition"
								{lang}
								bind:value={row.definition}
								aria-label="Meaning of term {i + 1}"
							/>
							{#if rowErr('glossary', i)}<p class="error">{rowErr('glossary', i)}</p>{/if}
						</fieldset>
					{/each}
				</section>
			{/if}

			{#if docs.length}
				<section class="part-section" aria-labelledby="t-docs">
					<h2 id="t-docs"><span class="num">{nums.docs}</span><span>Sections</span></h2>
					<p class="hint">
						Keep code blocks, commands and diagrams as they are; translate the words around them.
					</p>
					{#each docs as doc, i (i)}
						<fieldset class="doc-row">
							<legend class="original" lang="en">
								<strong>{original.sections[i]?.title}</strong>
							</legend>
							<details class="english">
								<summary>The English text</summary>
								<pre lang="en">{original.sections[i]?.body}</pre>
							</details>
							<input
								name="sec.{i}.title"
								class="doc-title"
								{lang}
								bind:value={doc.title}
								aria-label="Title of section {i + 1}"
							/>
							<textarea
								name="sec.{i}.body"
								rows="8"
								{lang}
								bind:value={doc.body}
								aria-label="Text of section {i + 1}"></textarea>
							{#if rowErr('sections', i)}<p class="error">{rowErr('sections', i)}</p>{/if}
						</fieldset>
					{/each}
				</section>
			{/if}
		{/if}

		<section class="part-section" aria-labelledby="t-sign">
			<h2 id="t-sign"><span class="num"></span><span>Sign-off</span></h2>
			{#if !local}<div class="field">
					<label for="message">What this revision changes</label>
					<input
						id="message"
						name="message"
						bind:value={message}
						maxlength="200"
						aria-invalid={err('message') ? 'true' : undefined}
					/>
					{#if err('message')}<p class="error">{err('message')}</p>{/if}
				</div>{/if}
			<div class="actions submit">
				<button class="button primary" aria-busy={busy} disabled={busy}>
					{busy ? 'Saving…' : `Save the ${into} translation`}
				</button>
				<a href="/e/{slug}?lang={lang}">Cancel</a>
			</div>
			<p class="after">
				{#if local}Saving writes {local.dir}/{slug}.{lang}.md beside the English file. Commit it
					with your change: it is reviewed in git.{:else if immediate}Saving makes it a new
					revision, live for people at once and checked by reviewers like any change. Agents keep
					reading the English.{:else}Saving files it as a new revision for review. Agents keep
					reading the English.{/if}
			</p>
		</section>
	</div>

	<aside aria-label="About translating">
		<section class="info">
			<h2>Translating</h2>
			<ul>
				<li>Translate the words, not the code: commands, paths, code blocks and links stay.</li>
				<li>The stack, the code map’s paths, the tags and the project are the English entry’s.</li>
				<li>
					When the English changes, the {into} is marked as behind until someone saves it again.
				</li>
			</ul>
		</section>
		{#if result?.findings?.length}
			<section class="info">
				<h2>Automated checks</h2>
				<Findings findings={result.findings} {labels} empty="Nothing flagged." />
			</section>
		{/if}
	</aside>
</form>

<style>
	.part-section > .hint,
	.part-section > .error {
		font-size: var(--t-sm);
		margin-bottom: 0.75rem;
		max-width: var(--measure);
	}

	.part-section > .hint {
		color: var(--ink-3);
	}

	.error {
		color: var(--spot-text);
		font-weight: 600;
		font-size: var(--t-sm);
	}

	.part-section > h2 label {
		font: inherit;
	}

	.field {
		max-width: 46rem;
	}

	/* The English beside each field: what is being translated. */
	.original {
		font-size: var(--t-sm);
		color: var(--ink-2);
		max-width: var(--measure);
	}

	.original.facts {
		display: grid;
		gap: 0.25rem;
		margin-bottom: 0.75rem;
		padding-left: 1.25rem;
		list-style: square;
	}

	.original.facts li::marker {
		color: var(--ink-3);
	}

	.prose-input {
		font-family: var(--sans);
		font-size: var(--t-base);
		min-height: 4rem;
	}

	.english {
		margin-bottom: 0.75rem;
		font-size: var(--t-sm);
	}

	.english summary {
		list-style: none;
		cursor: pointer;
		font-weight: 650;
		color: var(--ink-2);
		text-decoration: underline;
		text-decoration-color: var(--rule);
		text-underline-offset: 0.2em;
	}

	.english summary::-webkit-details-marker {
		display: none;
	}

	.english summary:hover {
		color: var(--ink);
		text-decoration-color: var(--spot);
	}

	.english pre {
		margin-top: 0.5rem;
		padding: 0.75rem;
		max-height: 24rem;
		overflow: auto;
		background: var(--wash);
		font-size: 0.8125rem;
		line-height: 1.55;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
		scrollbar-width: thin;
	}

	.rows {
		display: grid;
		gap: 0.5rem;
	}

	.code-row {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr);
		gap: 0.5rem 1rem;
		align-items: center;
	}

	.code-row code {
		font-size: 0.8125rem;
		overflow-wrap: anywhere;
		background: none;
		padding: 0;
	}

	.code-row .error,
	.term-row .error {
		grid-column: 1 / -1;
	}

	.term-row {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr);
		gap: 0.5rem;
		padding-block: 0.75rem;
		border-top: 1px solid var(--rule-faint);
	}

	.term-row legend {
		float: left;
		grid-column: 1 / -1;
		margin-bottom: 0.4rem;
	}

	.doc-row {
		display: grid;
		gap: 0.5rem;
		margin-top: 1.25rem;
		padding-top: 1rem;
		border-top: 1px solid var(--rule);
	}

	.doc-row legend {
		float: left;
	}

	.doc-title {
		font-weight: 650;
	}

	/* An article's editor takes the whole sheet; the notes follow it. */
	.sheet.wide > aside {
		grid-column: 1 / -1;
		position: static;
		max-height: none;
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(18rem, 1fr));
		column-gap: var(--gap);
	}

	.submit {
		margin-top: 1.75rem;
	}

	.after {
		margin-top: 0.75rem;
		font-size: var(--t-sm);
		color: var(--ink-3);
		max-width: var(--measure);
	}

	@media (max-width: 44rem) {
		.code-row,
		.term-row {
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
