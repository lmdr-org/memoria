<script lang="ts">
	import { enhance } from '$app/forms';
	import Findings from './Findings.svelte';
	import ArticleEditor from './ArticleEditor.svelte';
	import {
		ABOUTS,
		ABOUT_LABELS,
		KINDS,
		KIND_LABELS,
		STAGES,
		STAGE_LABELS,
		approvalClause,
		counted,
		reviewedByReviewers,
		type About,
		type Finding,
		type Kind,
		type RuleLevel,
		type Stage
	} from '#lib/entry.ts';

	interface Values {
		kind: Kind;
		space: string;
		slug: string;
		base: string;
		title: string;
		summary: string;
		tags: string;
		environment: { component: string; version: string; note: string }[];
		trigger: string;
		steps: string;
		verify: string;
		pitfalls: { symptom: string; cause: string; fix: string }[];
		rules: { level: RuleLevel; text: string }[];
		examples: string;
		files: { path: string; content: string }[];
		notes: string;
		verifiedOn: string;
		message: string;
		project: string;
		about: About | '';
		facts: string;
		codeMap: { path: string; note: string }[];
		glossary: { term: string; definition: string }[];
		sections: { title: string; body: string }[];
		body: string;
		partOf: string;
		uses: { project: string; note: string }[];
		target: string;
		stage: Stage | '';
		tasks: {
			id: string;
			text: string;
			done: boolean;
			doneOn: string;
			who: string;
			project: string;
			details: string;
		}[];
	}

	interface Result {
		values?: Values;
		issues?: Record<string, string>;
		findings?: Finding[];
		preview?: { markdown: string; tokens: number } | null;
		error?: string;
		checked?: boolean;
		imported?: { warnings: string[] };
	}

	interface Props {
		initial: Values;
		result: Result | null | undefined;
		isNew: boolean;
		spaces: { slug: string; name: string; owners: number }[];
		quorum: Record<Kind, number>;
		recipeImmediate: boolean;
		labels: Record<string, string>;
		/** Project datasheets an entry can belong to. */
		projects?: { slug: string; title: string }[];
		/** Local mode: saving writes a file in this folder; git does the rest. */
		local?: { dir: string } | null;
		/** Entries an article can [[link]] to. */
		linkables?: { slug: string; title: string }[];
	}

	let {
		initial,
		result,
		isNew,
		spaces,
		quorum,
		recipeImmediate,
		labels,
		projects = [],
		local = null,
		linkables = []
	}: Props = $props();

	// The form owns its values once it is on screen; a round-trip without
	// JavaScript re-renders the page with the values it received.
	// svelte-ignore state_referenced_locally
	const start = result?.values ?? initial;
	let kind = $state(start.kind);
	let space = $state(start.space);
	let title = $state(start.title);
	let summary = $state(start.summary);
	let tags = $state(start.tags);
	let trigger = $state(start.trigger);
	let steps = $state(start.steps);
	let verify = $state(start.verify);
	let examples = $state(start.examples);
	let notes = $state(start.notes);
	let verifiedOn = $state(start.verifiedOn);
	let message = $state(start.message);
	let typedSlug = $state<string | null>(start.slug || null);
	let env = $state(
		start.environment.length ? start.environment : [{ component: '', version: '', note: '' }]
	);
	let pits = $state(start.pitfalls.length ? start.pitfalls : [{ symptom: '', cause: '', fix: '' }]);
	let rules = $state(start.rules.length ? start.rules : [{ level: 'must' as RuleLevel, text: '' }]);
	let files = $state(start.files);
	let project = $state(start.project);
	let about = $state<About>(start.about || 'project');
	let facts = $state(start.facts);
	let codeMap = $state(start.codeMap.length ? start.codeMap : [{ path: '', note: '' }]);
	let glossary = $state(start.glossary);
	let docs = $state(start.sections);
	let body = $state(start.body);
	let partOf = $state(start.partOf);
	let uses = $state(start.uses);
	let target = $state(start.target);
	let stage = $state<Stage>(start.stage || 'active');
	let tasks = $state(start.tasks);
	const newTask = () => ({
		id: '',
		text: '',
		done: false,
		doneOn: '',
		who: '',
		project: '',
		details: ''
	});
	// Sections a datasheet usually has, offered as one-click starts.
	const SUGGESTED: Record<About, string[]> = {
		project: ['Purpose', 'Architecture', 'Data model', 'Operations'],
		feature: ['How it works', 'Configuration', 'Reusing it'],
		domain: ['Rules', 'Processes']
	};
	const suggestions = $derived(
		SUGGESTED[about].filter(
			(t) => !docs.some((d) => d.title.trim().toLowerCase() === t.toLowerCase())
		)
	);
	const moveDoc = (i: number, by: number) => {
		const j = i + by;
		if (j < 0 || j >= docs.length) return;
		[docs[i], docs[j]] = [docs[j], docs[i]];
	};
	let busy = $state<'check' | 'submit' | null>(null);

	const issues = $derived(result?.issues ?? {});

	function suggest(t: string) {
		return t
			.toLowerCase()
			.normalize('NFKD')
			.replace(/[\u0300-\u036f]/g, '')
			.replace(/[^a-z0-9]+/g, '-')
			.replace(/^-+|-+$/g, '')
			.split('-')
			.filter((w) => !['a', 'an', 'the', 'to', 'of', 'and', 'with', 'your', 'without'].includes(w))
			.slice(0, 7)
			.join('-')
			.slice(0, 64);
	}
	const slug = $derived(typedSlug ?? suggest(title));

	const err = (key: string) => issues[key];
	const rowErr = (prefix: string, i: number) =>
		Object.entries(issues).find(
			([k]) => k === `${prefix}.${i}` || k.startsWith(`${prefix}.${i}.`)
		)?.[1];

	// Section numbers follow the sheet this form produces.
	const sections = $derived.by(() => {
		const list =
			kind === 'article'
				? ['text']
				: kind === 'plan'
					? ['text', 'tasks']
					: kind === 'recipe'
						? ['env', 'steps', 'verify', 'pits', 'notes']
						: kind === 'standard'
							? ['env', 'rules', 'examples', 'notes']
							: kind === 'datasheet'
								? ['facts', 'env', 'uses', 'code', 'glossary', 'docs']
								: ['trigger', 'steps', 'verify', 'files', 'pits', 'notes'];
		return Object.fromEntries(list.map((id, i) => [id, String(i + 1)]));
	});

	const publishing = $derived.by(() => {
		if (local)
			return `Saving writes ${isNew ? `${local.dir}/${slug || '…'}.md` : `its file in ${local.dir}/`}. Commit it with your change: it is reviewed in git, with the code.`;
		const sp = spaces.find((x) => x.slug === space) ?? { name: space, owners: 0 };
		const clause = approvalClause(kind, sp.name, sp.owners, quorum[kind]);
		return reviewedByReviewers(kind) && recipeImmediate
			? `Submitting makes it live for people at once. Agents get it when ${clause}.`
			: `Submitting files it for review. It goes live when ${clause}.`;
	});

	const submitting = ({ submitter }: { submitter: HTMLElement | null }) => {
		busy = submitter?.getAttribute('formaction')?.includes('submit') ? 'submit' : 'check';
		return async ({ update }: { update: (o?: { reset?: boolean }) => Promise<void> }) => {
			await update({ reset: false });
			busy = null;
		};
	};
</script>

{#if result?.error}
	<p class="flash error" role="alert">{result.error}</p>
{:else if result?.imported}
	<div class="flash ok" role="status">
		<p>
			Filled from Markdown{result.imported.warnings.length
				? `, with ${counted(result.imported.warnings.length, 'note')}`
				: ''}. Read every section, then check it; nothing is filed until you submit.
		</p>
		{#if result.imported.warnings.length}
			<ul class="import-notes">
				{#each result.imported.warnings as w, i (i)}<li>{w}</li>{/each}
			</ul>
		{/if}
	</div>
{:else if result?.checked}
	<p class="flash ok" role="status">
		Checked: {result.findings?.length
			? `${counted(result.findings.length, 'item')} flagged for reviewers`
			: 'nothing flagged'}. Nothing is filed until you submit.
	</p>
{/if}

<form
	method="POST"
	class="sheet"
	class:wide={kind === 'article' || kind === 'plan'}
	use:enhance={submitting}
	novalidate
>
	<input type="hidden" name="base" value={start.base} />
	<div class="body">
		{#if isNew}
			<section class="part-section" aria-labelledby="f-kind">
				<h2 id="f-kind"><span class="num"></span><span>Type and space</span></h2>
				<fieldset class="kinds">
					<legend class="visually-hidden">Type</legend>
					{#each KINDS as k (k)}
						<label class="kind-choice" class:on={kind === k}>
							<input type="radio" name="kind" value={k} bind:group={kind} />
							<span class="kname">{KIND_LABELS[k].one}</span>
							<span class="kblurb">{KIND_LABELS[k].blurb}</span>
						</label>
					{/each}
				</fieldset>
				<div class="field space">
					<label for="space">Space</label>
					<select
						id="space"
						name="space"
						bind:value={space}
						aria-invalid={err('space') ? 'true' : undefined}
					>
						{#each spaces as s (s.slug)}<option value={s.slug}>{s.name}</option>{/each}
					</select>
					{#if err('space')}<p class="error">{err('space')}</p>{/if}
				</div>
			</section>
		{:else}
			<input type="hidden" name="kind" value={kind} />
		{/if}

		<section class="part-section" aria-labelledby="f-head">
			<h2 id="f-head">
				<span class="num"></span><span>
					{kind === 'standard'
						? 'Standard'
						: kind === 'skill'
							? 'Skill'
							: kind === 'datasheet'
								? 'Datasheet'
								: kind === 'article'
									? 'Article'
									: kind === 'plan'
										? 'Plan'
										: 'Problem'}
				</span>
			</h2>

			<div class="field">
				<label for="title">Title</label>
				<p class="hint" id="title-hint">
					{#if kind === 'datasheet'}What it describes: the project’s name, or a feature such as
						“Authentication”.{:else if kind === 'article'}What it explains, the way people would
						look for it: “Memoria, explained”, “How we deploy”.{:else if kind === 'recipe'}The
						problem, in the words someone would type into a search box.{:else if kind === 'standard'}The
						rule of the house, as a statement: “Commit messages follow Conventional Commits”.{:else}What
						the skill does: “SvelteKit + Tauri app for web, Android and Linux”.{/if}
				</p>
				<input
					id="title"
					name="title"
					bind:value={title}
					maxlength="100"
					required
					aria-describedby="title-hint{err('title') ? ' title-err' : ''}"
					aria-invalid={err('title') ? 'true' : undefined}
				/>
				{#if err('title')}<p class="error" id="title-err">{err('title')}</p>{/if}
			</div>

			{#if isNew}
				<div class="field">
					<label for="slug">Slug</label>
					<p class="hint" id="slug-hint">
						The permanent name. Agents fetch <code>
							/e/{slug || 'slug'}.md
						</code>{#if kind === 'skill'}; it is also the skill’s name{/if}.
					</p>
					<input
						id="slug"
						name="slug"
						class="mono-input"
						value={slug}
						oninput={(e) => (typedSlug = e.currentTarget.value)}
						maxlength="64"
						aria-describedby="slug-hint{err('slug') ? ' slug-err' : ''}"
						aria-invalid={err('slug') ? 'true' : undefined}
					/>
					{#if err('slug')}<p class="error" id="slug-err">{err('slug')}</p>{/if}
				</div>
			{/if}

			<div class="field">
				<label for="summary">Summary</label>
				<p class="hint" id="summary-hint">
					One or two sentences. Shown in search results and to agents first.
				</p>
				<textarea
					id="summary"
					name="summary"
					class="prose-input"
					rows="2"
					maxlength="280"
					bind:value={summary}
					aria-describedby="summary-hint{err('summary') ? ' summary-err' : ''}"
					aria-invalid={err('summary') ? 'true' : undefined}></textarea>
				{#if err('summary')}<p class="error" id="summary-err">{err('summary')}</p>{/if}
			</div>

			<div class="field">
				<label for="tags">Tags</label>
				<p class="hint" id="tags-hint">
					{#if kind === 'standard'}The stacks it applies to, e.g. “typescript, api”. Agents get it
						when their project has one of these tags; “all” applies it everywhere.{:else}One to
						eight lowercase words, separated by commas.{/if}
				</p>
				<input
					id="tags"
					name="tags"
					bind:value={tags}
					aria-describedby="tags-hint{err('tags') || err('tags.0') ? ' tags-err' : ''}"
					aria-invalid={err('tags') || err('tags.0') ? 'true' : undefined}
				/>
				{#if err('tags') || err('tags.0')}<p class="error" id="tags-err">
						{err('tags') ?? err('tags.0')}
					</p>{/if}
			</div>

			{#if kind === 'datasheet'}
				<fieldset class="field abouts">
					<legend class="label">It describes</legend>
					{#each ABOUTS as a (a)}
						<label class="choice">
							<input type="radio" name="about" value={a} bind:group={about} />
							<span><strong>{ABOUT_LABELS[a].one}</strong>: {ABOUT_LABELS[a].blurb}</span>
						</label>
					{/each}
				</fieldset>
			{/if}

			{#if projects.length && !(kind === 'datasheet' && about === 'project')}
				<div class="field">
					<label for="project">Project</label>
					<p class="hint" id="project-hint">
						The project it belongs to, if any. It then appears on the project’s datasheet, and in
						the context agents get for that project.
					</p>
					<select id="project" name="project" bind:value={project} aria-describedby="project-hint">
						<option value="">None</option>
						{#each projects as p (p.slug)}<option value={p.slug}>{p.title}</option>{/each}
					</select>
					{#if err('project')}<p class="error">{err('project')}</p>{/if}
				</div>
			{/if}

			{#if kind === 'datasheet' && about === 'project'}
				<div class="field">
					<label for="partOf">Part of</label>
					<p class="hint" id="partof-hint">
						The suite or group it belongs to, itself a project datasheet. The graph of projects
						draws a suite as one band.
					</p>
					<select id="partOf" name="partOf" bind:value={partOf} aria-describedby="partof-hint">
						<option value="">None</option>
						{#each projects.filter((p) => p.slug !== typedSlug) as p (p.slug)}<option
								value={p.slug}
							>
								{p.title}
							</option>{/each}
					</select>
					{#if err('partOf')}<p class="error">{err('partOf')}</p>{/if}
				</div>
			{/if}

			{#if kind === 'plan'}
				<div class="plan-head">
					<div class="field">
						<label for="target">Target</label>
						<p class="hint" id="target-hint">The version it aims at; empty for a workstream.</p>
						<input
							id="target"
							name="target"
							class="mono-input"
							placeholder="0.7.0"
							maxlength="40"
							bind:value={target}
							aria-describedby="target-hint"
						/>
						{#if err('target')}<p class="error">{err('target')}</p>{/if}
					</div>
					<fieldset class="field stages">
						<legend class="label">Stage</legend>
						{#each STAGES as st (st)}
							<label class="choice">
								<input type="radio" name="stage" value={st} bind:group={stage} />
								<span><strong>{STAGE_LABELS[st].one}</strong>: {STAGE_LABELS[st].blurb}</span>
							</label>
						{/each}
					</fieldset>
				</div>
			{/if}
		</section>

		{#if kind === 'datasheet'}
			<section class="part-section" aria-labelledby="f-facts">
				<h2 id="f-facts">
					<span class="num">{sections.facts}</span><label for="facts">Key facts</label>
				</h2>
				<p class="hint" id="facts-hint">
					One per line, up to fifteen. Agents read these first, and often nothing else: what it is
					for, what it relies on, what never to do.
				</p>
				<textarea
					id="facts"
					name="facts"
					class="prose-input"
					rows="6"
					bind:value={facts}
					aria-describedby="facts-hint"
					aria-invalid={err('facts') || err('facts.0') ? 'true' : undefined}></textarea>
				{#if err('facts') || rowErr('facts', 0)}<p class="error">
						{err('facts') ?? rowErr('facts', 0)}
					</p>{/if}
			</section>
		{/if}

		{#if kind === 'skill'}
			<section class="part-section" aria-labelledby="f-trigger">
				<h2 id="f-trigger">
					<span class="num">{sections.trigger}</span><label for="trigger">When to use it</label>
				</h2>
				<p class="hint" id="trigger-hint">
					Starts with “Use when”. Agents decide from this sentence alone whether to load the skill,
					so name the situations and the words a request would contain.
				</p>
				<textarea
					id="trigger"
					name="trigger"
					class="prose-input"
					rows="3"
					maxlength="1024"
					bind:value={trigger}
					aria-describedby="trigger-hint"
					aria-invalid={err('trigger') ? 'true' : undefined}></textarea>
				{#if err('trigger')}<p class="error">{err('trigger')}</p>{/if}
			</section>
		{/if}

		{#if kind === 'article' || kind === 'plan'}
			<section class="part-section" aria-labelledby="f-text">
				<h2 id="f-text">
					<span class="num">{sections.text}</span><span id="f-text-label">Text</span>
				</h2>
				<p class="hint" id="text-hint">
					{#if kind === 'plan'}Why this work, the design chosen, the questions still open. A lead
						first, then a <code>##</code> heading per part. The tasks come below.{:else}Written for
						people: the context, how things fit together, examples of use. A lead first, then a
						<code>##</code> heading for each part; each becomes a numbered section with its own entry
						in the contents.{/if} Link other entries with <code>[[slug]]</code>.
				</p>
				{#if err('body')}<p class="error" id="text-err">{err('body')}</p>{/if}
				<ArticleEditor
					bind:value={body}
					name="body"
					id="body"
					labelledby="f-text-label"
					describedby="text-hint{err('body') ? ' text-err' : ''}"
					invalid={!!err('body')}
					{linkables}
				/>
			</section>
			{#if kind === 'plan'}
				<section class="part-section" aria-labelledby="f-tasks">
					<h2 id="f-tasks"><span class="num">{sections.tasks}</span><span>Tasks</span></h2>
					<p class="hint">
						One line each: what to do. Who does it: <code>agent</code>, a person’s handle, or nobody
						yet. The project it is done in, when not the plan’s. Details hold what a person needs to
						act: the commands, the entries to create, never a secret’s value.
					</p>
					{#if err('tasks')}<p class="error">{err('tasks')}</p>{/if}
					<div class="rows">
						{#each tasks as t, i (i)}
							<fieldset class="task-row">
								<legend class="visually-hidden">Task {i + 1}</legend>
								<input type="hidden" name="task.{i}.id" value={t.id} />
								<input type="hidden" name="task.{i}.doneOn" value={t.doneOn} />
								<label class="done-box">
									<input type="checkbox" name="task.{i}.done" bind:checked={t.done} />
									<span class="tn">{t.id ? `#${t.id}` : 'new'}</span>
								</label>
								<input
									name="task.{i}.text"
									bind:value={t.text}
									placeholder="Create the signing key in the vault"
									aria-label="Task {i + 1}"
								/>
								<input
									name="task.{i}.who"
									class="mono-input"
									bind:value={t.who}
									placeholder="agent"
									aria-label="Who does task {i + 1}"
								/>
								<input
									name="task.{i}.project"
									class="mono-input"
									bind:value={t.project}
									placeholder={project || 'project'}
									aria-label="Project of task {i + 1}"
								/>
								<textarea
									name="task.{i}.details"
									class="mono-input details"
									rows={t.details ? 4 : 1}
									bind:value={t.details}
									placeholder="Details: commands, entries, checks"
									aria-label="Details of task {i + 1}"></textarea>
								<button
									type="button"
									class="linkish"
									onclick={() => (tasks = tasks.filter((_, j) => j !== i))}
									aria-label="Remove task {i + 1}"
								>
									Remove
								</button>
								{#if rowErr('tasks', i)}<p class="error">{rowErr('tasks', i)}</p>{/if}
							</fieldset>
						{/each}
					</div>
					<p>
						<button type="button" class="linkish" onclick={() => tasks.push(newTask())}>
							Add a task
						</button>
					</p>
				</section>
			{/if}
		{:else}<section class="part-section" aria-labelledby="f-env">
				<h2 id="f-env">
					<span class="num">{sections.env ?? ''}</span><span>
						{kind === 'recipe'
							? 'Operating conditions'
							: kind === 'standard'
								? 'Scope'
								: kind === 'datasheet'
									? 'Stack'
									: 'Applies to'}
					</span>
				</h2>
				<p class="hint">
					{#if kind === 'recipe'}Each component the procedure depends on, and the versions it
						applies to.{:else if kind === 'datasheet'}What it is built on, with versions.{:else}Optional:
						components and versions this applies to.{/if}
				</p>
				{#if err('environment')}<p class="error">{err('environment')}</p>{/if}
				<div class="rows">
					<div class="row-head" aria-hidden="true">
						<span>Component</span><span>Version</span><span>Notes</span><span></span>
					</div>
					{#each env as row, i (i)}
						<fieldset class="env-row">
							<legend class="visually-hidden">Component {i + 1}</legend>
							<input
								name="env.{i}.component"
								bind:value={row.component}
								placeholder={kind === 'datasheet' ? 'SvelteKit' : 'Proxmox VE'}
								aria-label="Component {i + 1}"
							/>
							<input
								name="env.{i}.version"
								bind:value={row.version}
								placeholder={kind === 'datasheet' ? '3' : '8.x'}
								aria-label="Version of component {i + 1}"
							/>
							<input
								name="env.{i}.note"
								bind:value={row.note}
								placeholder="optional"
								aria-label="Notes on component {i + 1}"
							/>
							<button
								type="button"
								class="linkish"
								onclick={() => (env = env.filter((_, j) => j !== i))}
								aria-label="Remove component {i + 1}"
							>
								Remove
							</button>
							{#if rowErr('environment', i)}<p class="error">{rowErr('environment', i)}</p>{/if}
						</fieldset>
					{/each}
				</div>
				<p>
					<button
						type="button"
						class="linkish"
						onclick={() => env.push({ component: '', version: '', note: '' })}
					>
						Add a component
					</button>
				</p>
			</section>{/if}

		{#if kind === 'datasheet' && about === 'project'}
			<section class="part-section" aria-labelledby="f-uses">
				<h2 id="f-uses"><span class="num">{sections.uses}</span><span>Uses</span></h2>
				<p class="hint">
					The projects it is built on, and what for: a library, a plugin, build images, the cluster
					it runs on. They draw the graph of projects, and tell an agent in one of them what a
					change reaches.
				</p>
				{#if err('uses')}<p class="error">{err('uses')}</p>{/if}
				<div class="rows">
					{#each uses as row, i (i)}
						<fieldset class="pair-row">
							<legend class="visually-hidden">Project used {i + 1}</legend>
							<input
								name="use.{i}.project"
								class="mono-input"
								bind:value={row.project}
								list="project-slugs"
								placeholder="accounts"
								aria-label="Project used {i + 1}"
							/>
							<input
								name="use.{i}.note"
								bind:value={row.note}
								placeholder="sign-in, called over HTTP"
								aria-label="What project {i + 1} is used for"
							/>
							<button
								type="button"
								class="linkish"
								onclick={() => (uses = uses.filter((_, j) => j !== i))}
								aria-label="Remove project used {i + 1}"
							>
								Remove
							</button>
							{#if rowErr('uses', i)}<p class="error">{rowErr('uses', i)}</p>{/if}
						</fieldset>
					{/each}
				</div>
				<datalist id="project-slugs">
					{#each projects as p (p.slug)}<option value={p.slug}>{p.title}</option>{/each}
				</datalist>
				<p>
					<button
						type="button"
						class="linkish"
						onclick={() => uses.push({ project: '', note: '' })}
					>
						Add a project it uses
					</button>
				</p>
			</section>
		{/if}

		{#if kind === 'datasheet'}
			<section class="part-section" aria-labelledby="f-code">
				<h2 id="f-code"><span class="num">{sections.code}</span><span>Code map</span></h2>
				<p class="hint">
					Where it lives, from the repository root, and what each place holds. An agent reads the
					code there instead of a description of it.
				</p>
				<div class="rows">
					{#each codeMap as row, i (i)}
						<fieldset class="pair-row">
							<legend class="visually-hidden">Path {i + 1}</legend>
							<input
								name="code.{i}.path"
								class="mono-input"
								bind:value={row.path}
								placeholder="src/lib/server/auth.ts"
								aria-label="Path {i + 1}"
							/>
							<input
								name="code.{i}.note"
								bind:value={row.note}
								placeholder="sessions, passwords, tokens"
								aria-label="What path {i + 1} holds"
							/>
							<button
								type="button"
								class="linkish"
								onclick={() => (codeMap = codeMap.filter((_, j) => j !== i))}
								aria-label="Remove path {i + 1}"
							>
								Remove
							</button>
							{#if rowErr('codeMap', i)}<p class="error">{rowErr('codeMap', i)}</p>{/if}
						</fieldset>
					{/each}
				</div>
				<p>
					<button
						type="button"
						class="linkish"
						onclick={() => codeMap.push({ path: '', note: '' })}
					>
						Add a path
					</button>
				</p>
			</section>

			<section class="part-section" aria-labelledby="f-glossary">
				<h2 id="f-glossary"><span class="num">{sections.glossary}</span><span>Glossary</span></h2>
				<p class="hint">
					The words of the trade, as this team uses them. Optional; agents get it with the key facts
					when it is short.
				</p>
				<div class="rows">
					{#each glossary as row, i (i)}
						<fieldset class="pair-row">
							<legend class="visually-hidden">Term {i + 1}</legend>
							<input
								name="term.{i}.term"
								bind:value={row.term}
								placeholder="Credit note"
								aria-label="Term {i + 1}"
							/>
							<input
								name="term.{i}.definition"
								bind:value={row.definition}
								placeholder="Cancels an invoice; an invoice is never deleted."
								aria-label="Meaning of term {i + 1}"
							/>
							<button
								type="button"
								class="linkish"
								onclick={() => (glossary = glossary.filter((_, j) => j !== i))}
								aria-label="Remove term {i + 1}"
							>
								Remove
							</button>
							{#if rowErr('glossary', i)}<p class="error">{rowErr('glossary', i)}</p>{/if}
						</fieldset>
					{/each}
				</div>
				<p>
					<button
						type="button"
						class="linkish"
						onclick={() => glossary.push({ term: '', definition: '' })}
					>
						Add a term
					</button>
				</p>
			</section>

			<section class="part-section" aria-labelledby="f-docs">
				<h2 id="f-docs"><span class="num">{sections.docs}</span><span>Sections</span></h2>
				<p class="hint">
					Each one an agent can fetch on its own, so keep them focused: a few hundred words each.
					Markdown, <code>###</code> for sub-headings, diagrams as <code>```mermaid</code> blocks.
				</p>
				{#if err('sections')}<p class="error">{err('sections')}</p>{/if}
				{#each docs as doc, i (i)}
					<fieldset class="doc-row">
						<legend class="visually-hidden">Section {i + 1}</legend>
						<input
							name="sec.{i}.title"
							class="doc-title"
							bind:value={doc.title}
							placeholder="Architecture"
							aria-label="Title of section {i + 1}"
						/>
						<textarea
							name="sec.{i}.body"
							rows="8"
							bind:value={doc.body}
							aria-label="Text of section {i + 1}"></textarea>
						<p class="doc-actions">
							<button
								type="button"
								class="linkish"
								disabled={i === 0}
								onclick={() => moveDoc(i, -1)}
								aria-label="Move section {i + 1} up"
							>
								Move up
							</button>
							<button
								type="button"
								class="linkish"
								disabled={i === docs.length - 1}
								onclick={() => moveDoc(i, 1)}
								aria-label="Move section {i + 1} down"
							>
								Move down
							</button>
							<button
								type="button"
								class="linkish"
								onclick={() => (docs = docs.filter((_, j) => j !== i))}
								aria-label="Remove section {i + 1}"
							>
								Remove
							</button>
						</p>
						{#if rowErr('sections', i)}<p class="error">{rowErr('sections', i)}</p>{/if}
					</fieldset>
				{/each}
				<p class="doc-add">
					<button type="button" class="linkish" onclick={() => docs.push({ title: '', body: '' })}>
						Add a section
					</button>
					{#each suggestions as t (t)}
						<button type="button" class="linkish" onclick={() => docs.push({ title: t, body: '' })}>
							{t}
						</button>
					{/each}
				</p>
			</section>
		{/if}

		{#if kind === 'standard'}
			<section class="part-section" aria-labelledby="f-rules">
				<h2 id="f-rules"><span class="num">{sections.rules}</span><span>Rules</span></h2>
				<p class="hint">
					One requirement per rule. MUST is mandatory; SHOULD needs a stated reason to skip; MAY is
					allowed. Markdown, links with
					<code>[[slug]]</code>.
				</p>
				{#if err('rules')}<p class="error">{err('rules')}</p>{/if}
				{#each rules as rule, i (i)}
					<fieldset class="rule-row">
						<legend class="visually-hidden">Rule {i + 1}</legend>
						<span class="rn">R{i + 1}</span>
						<select
							name="rule.{i}.level"
							bind:value={rule.level}
							aria-label="Level of rule {i + 1}"
						>
							<option value="must">MUST</option>
							<option value="should">SHOULD</option>
							<option value="may">MAY</option>
						</select>
						<textarea
							name="rule.{i}.text"
							class="prose-input"
							rows="2"
							bind:value={rule.text}
							aria-label="Text of rule {i + 1}"></textarea>
						<button
							type="button"
							class="linkish"
							onclick={() => (rules = rules.filter((_, j) => j !== i))}
							aria-label="Remove rule {i + 1}"
						>
							Remove
						</button>
						{#if rowErr('rules', i)}<p class="error">{rowErr('rules', i)}</p>{/if}
					</fieldset>
				{/each}
				<p>
					<button
						type="button"
						class="linkish"
						onclick={() => rules.push({ level: 'must', text: '' })}
					>
						Add a rule
					</button>
				</p>
			</section>

			<section class="part-section" aria-labelledby="f-examples">
				<h2 id="f-examples">
					<span class="num">{sections.examples}</span><label for="examples">Examples</label>
				</h2>
				<p class="hint" id="examples-hint">
					What following it looks like, and what not to do. Markdown with code blocks.
				</p>
				<textarea
					id="examples"
					name="examples"
					rows="10"
					bind:value={examples}
					aria-describedby="examples-hint"></textarea>
				{#if err('examples')}<p class="error">{err('examples')}</p>{/if}
			</section>
		{:else if kind !== 'datasheet' && kind !== 'article' && kind !== 'plan'}
			<section class="part-section" aria-labelledby="f-steps">
				<h2 id="f-steps">
					<span class="num">{sections.steps}</span><label for="steps">
						{kind === 'skill' ? 'Instructions' : 'Procedure'}
					</label>
				</h2>
				<p class="hint" id="steps-hint">
					Markdown. A numbered list: each item becomes a step readers can mark as run. Commands in
					fenced blocks (<code>```sh</code>), links to other entries with <code>[[slug]]</code>.
				</p>
				<textarea
					id="steps"
					name="steps"
					rows="14"
					bind:value={steps}
					aria-describedby="steps-hint{err('steps') ? ' steps-err' : ''}"
					aria-invalid={err('steps') ? 'true' : undefined}></textarea>
				{#if err('steps')}<p class="error" id="steps-err">{err('steps')}</p>{/if}
			</section>

			<section class="part-section" aria-labelledby="f-verify">
				<h2 id="f-verify">
					<span class="num">{sections.verify}</span><label for="verify">Verification</label>
				</h2>
				<p class="hint" id="verify-hint">
					How to check that it worked: a command and what it should print.
				</p>
				<textarea
					id="verify"
					name="verify"
					rows="5"
					bind:value={verify}
					aria-describedby="verify-hint"></textarea>
				{#if err('verify')}<p class="error">{err('verify')}</p>{/if}
			</section>
		{/if}

		{#if kind === 'skill'}
			<section class="part-section" aria-labelledby="f-files">
				<h2 id="f-files"><span class="num">{sections.files}</span><span>Files</span></h2>
				<p class="hint">
					Templates and references shipped next to SKILL.md. Text only, paths like <code>
						templates/ci.yml
					</code>.
				</p>
				{#if err('files')}<p class="error">{err('files')}</p>{/if}
				{#each files as f, i (i)}
					<fieldset class="file">
						<legend class="visually-hidden">File {i + 1}</legend>
						<div class="field">
							<label for="file-{i}-path">Path</label>
							<input
								id="file-{i}-path"
								name="file.{i}.path"
								class="mono-input"
								bind:value={f.path}
							/>
						</div>
						<div class="field">
							<label for="file-{i}-content">Content</label>
							<textarea
								id="file-{i}-content"
								name="file.{i}.content"
								rows="8"
								bind:value={f.content}></textarea>
						</div>
						{#if rowErr('files', i)}<p class="error">{rowErr('files', i)}</p>{/if}
						<button
							type="button"
							class="linkish"
							onclick={() => (files = files.filter((_, j) => j !== i))}
						>
							Remove {f.path || `file ${i + 1}`}
						</button>
					</fieldset>
				{/each}
				<p>
					<button
						type="button"
						class="linkish"
						onclick={() => files.push({ path: '', content: '' })}
					>
						Add a file
					</button>
				</p>
			</section>
		{/if}

		{#if kind === 'recipe' || kind === 'skill'}
			<section class="part-section" aria-labelledby="f-pits">
				<h2 id="f-pits"><span class="num">{sections.pits}</span><span>Pitfalls</span></h2>
				<p class="hint">
					What goes wrong, why, and the fix. Start the symptom with what the reader sees, such as
					the error message.
				</p>
				{#each pits as p, i (i)}
					<fieldset class="pit">
						<legend>Pitfall {i + 1}</legend>
						<div class="field">
							<label for="pit-{i}-symptom">Symptom</label>
							<input id="pit-{i}-symptom" name="pit.{i}.symptom" bind:value={p.symptom} />
						</div>
						<div class="field">
							<label for="pit-{i}-cause">Cause</label>
							<input id="pit-{i}-cause" name="pit.{i}.cause" bind:value={p.cause} />
						</div>
						<div class="field">
							<label for="pit-{i}-fix">Fix</label>
							<textarea id="pit-{i}-fix" name="pit.{i}.fix" rows="2" bind:value={p.fix}></textarea>
						</div>
						{#if rowErr('pitfalls', i)}<p class="error">{rowErr('pitfalls', i)}</p>{/if}
						<button
							type="button"
							class="linkish"
							onclick={() => (pits = pits.filter((_, j) => j !== i))}
						>
							Remove pitfall {i + 1}
						</button>
					</fieldset>
				{/each}
				<p>
					<button
						type="button"
						class="linkish"
						onclick={() => pits.push({ symptom: '', cause: '', fix: '' })}
					>
						Add a pitfall
					</button>
				</p>
			</section>
		{/if}

		{#if kind !== 'datasheet' && kind !== 'article' && kind !== 'plan'}<section
				class="part-section"
				aria-labelledby="f-notes"
			>
				<h2 id="f-notes">
					<span class="num">{sections.notes}</span><label for="notes">
						{kind === 'standard' ? 'Rationale and exceptions' : 'Notes'}
					</label>
				</h2>
				<p class="hint" id="notes-hint">
					{#if kind === 'standard'}Why the rules exist, and when they do not apply.{:else}Optional
						background and alternatives.{/if}
					Agents only get it when they ask for the full entry.
				</p>
				<textarea id="notes" name="notes" rows="5" bind:value={notes} aria-describedby="notes-hint"
				></textarea>
			</section>{/if}

		<section class="part-section" aria-labelledby="f-sign">
			<h2 id="f-sign"><span class="num"></span><span>Sign-off</span></h2>
			{#if kind !== 'standard' && kind !== 'article' && kind !== 'plan'}
				<div class="field">
					<label for="verifiedOn">
						{kind === 'datasheet' ? 'Last checked against the code on' : 'Last run successfully on'}
					</label>
					<p class="hint" id="verified-hint">
						{kind === 'datasheet'
							? 'Leave empty if you have not checked it yourself.'
							: 'Leave empty if you have not run it yourself.'}
					</p>
					<input
						id="verifiedOn"
						name="verifiedOn"
						type="date"
						bind:value={verifiedOn}
						class="date"
						aria-describedby="verified-hint"
						aria-invalid={err('verifiedOn') ? 'true' : undefined}
					/>
					{#if err('verifiedOn')}<p class="error">{err('verifiedOn')}</p>{/if}
				</div>
			{/if}
			{#if !local}<div class="field">
					<label for="message">What this revision changes</label>
					<p class="hint" id="message-hint">
						One line for the history, e.g. “Add the XFS case to step 2.5”.
					</p>
					<input
						id="message"
						name="message"
						bind:value={message}
						maxlength="200"
						aria-describedby="message-hint{err('message') ? ' message-err' : ''}"
						aria-invalid={err('message') ? 'true' : undefined}
					/>
					{#if err('message')}<p class="error" id="message-err">{err('message')}</p>{/if}
				</div>{/if}
			<div class="actions submit">
				<button class="button" formaction="?/check" aria-busy={busy === 'check'} disabled={!!busy}>
					{busy === 'check' ? 'Checking…' : 'Check'}
				</button>
				<button
					class="button primary"
					formaction="?/submit"
					aria-busy={busy === 'submit'}
					disabled={!!busy}
				>
					{busy === 'submit' ? (local ? 'Saving…' : 'Filing…') : local ? 'Save' : 'Submit'}
				</button>
			</div>
			<p class="hint after">{publishing}</p>
		</section>
	</div>

	<aside aria-label="Checks and preview">
		<section class="info">
			<h2>Automated checks</h2>
			{#if result?.findings}
				<Findings findings={result.findings} {labels} empty="Nothing flagged." />
			{:else}
				<p>
					Run Check to see what reviewers will be shown: invisible characters, instructions aimed at
					a model, scripts piped to a shell, secrets, encoded blobs.
				</p>
			{/if}
		</section>
		{#if result?.preview}
			<section class="info">
				<h2>What agents will get</h2>
				<p>{result.preview.tokens.toLocaleString('en')} tokens of Markdown once reviewed.</p>
				<pre class="preview">{result.preview.markdown}</pre>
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

	.kinds {
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 1fr));
		column-gap: 1.5rem;
		border-top: 1px solid var(--ink);
		border-bottom: 1px solid var(--rule);
		max-width: 66rem;
	}

	/* An article's editor takes the whole sheet; the checks follow it. */
	.sheet.wide > aside {
		grid-column: 1 / -1;
		position: static;
		max-height: none;
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(18rem, 1fr));
		column-gap: var(--gap);
	}

	.kind-choice {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		gap: 0.2rem 0.6rem;
		padding: 0.9rem 1rem 1rem 0;
		cursor: pointer;
	}

	.kind-choice input {
		margin: 0;
		transform: translateY(0.15em);
	}

	.kname {
		font-weight: 700;
	}

	.kblurb {
		grid-column: 2;
		font-size: var(--t-sm);
		color: var(--ink-2);
	}

	.kind-choice.on .kname {
		text-decoration: underline;
		text-decoration-thickness: 2px;
		text-underline-offset: 0.25em;
	}

	.space {
		margin-top: 1.25rem;
		max-width: 20rem;
	}

	.prose-input {
		font-family: var(--sans);
		font-size: var(--t-base);
		min-height: 4rem;
	}

	.mono-input {
		font-family: var(--mono);
		font-size: 0.875rem;
	}

	.date {
		max-width: 12rem;
	}

	.rows {
		display: grid;
		gap: 0.5rem;
	}

	.row-head,
	.env-row {
		display: grid;
		grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr) minmax(0, 1.4fr) 4.5rem;
		gap: 0.5rem;
		align-items: center;
	}

	.row-head {
		font-size: 0.75rem;
		font-weight: 650;
		font-stretch: 88%;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		padding-bottom: 0.35rem;
		border-bottom: 1px solid var(--ink);
	}

	.env-row .error {
		grid-column: 1 / -1;
	}

	.env-row .linkish,
	.rule-row .linkish {
		justify-self: start;
		font-size: var(--t-sm);
	}

	.rule-row {
		display: grid;
		grid-template-columns: 2.25rem 7.5rem minmax(0, 1fr) 4.5rem;
		gap: 0.5rem;
		align-items: start;
		padding-block: 0.6rem;
		border-top: 1px solid var(--rule-faint);
	}

	.rule-row .rn {
		font-weight: 700;
		padding-top: 0.55rem;
		font-variant-numeric: tabular-nums;
	}

	.rule-row .linkish {
		padding-top: 0.6rem;
	}

	.rule-row .error {
		grid-column: 3 / -1;
	}

	.pit,
	.file {
		display: grid;
		gap: 0.75rem;
		padding-block: 1rem;
		border-top: 1px solid var(--rule);
	}

	.pit .field + .field,
	.file .field + .field {
		margin-top: 0;
	}

	.pit legend {
		float: left;
		font-size: var(--t-sm);
		font-weight: 700;
		margin-bottom: 0.25rem;
	}

	.pit .linkish,
	.file .linkish {
		justify-self: start;
		font-size: var(--t-sm);
	}

	.part-section p > .linkish {
		margin-top: 0.75rem;
		font-size: var(--t-sm);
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

	.preview {
		margin-top: 0.5rem;
		padding: 0.75rem;
		max-height: 32rem;
		overflow: auto;
		background: var(--wash);
		font-size: 0.75rem;
		line-height: 1.5;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
		scrollbar-width: thin;
	}

	@media (max-width: 44rem) {
		.kinds {
			grid-template-columns: minmax(0, 1fr);
		}

		.kind-choice + .kind-choice {
			border-top: 1px solid var(--rule-faint);
		}

		.row-head {
			display: none;
		}

		.env-row {
			grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
			padding-bottom: 0.75rem;
			border-bottom: 1px solid var(--rule-faint);
		}

		.env-row input:nth-of-type(3),
		.env-row .linkish {
			grid-column: 1 / -1;
		}

		.rule-row {
			grid-template-columns: 2.25rem minmax(0, 1fr);
		}

		.rule-row textarea,
		.rule-row .linkish,
		.rule-row .error {
			grid-column: 1 / -1;
		}
	}

	.import-notes {
		margin-top: 0.5rem;
		padding-left: 1.25rem;
		font-weight: 400;
		color: var(--ink-2);
		list-style: square;
	}

	.import-notes li + li {
		margin-top: 0.25rem;
	}

	.abouts .choice {
		font-size: var(--t-sm);
		font-weight: 400;
		color: var(--ink-2);
	}

	.abouts strong {
		color: var(--ink);
	}

	.abouts,
	.stages {
		display: grid;
		gap: 0.45rem;
		margin-top: 1.25rem;
	}

	.stages .choice {
		font-size: var(--t-sm);
		font-weight: 400;
		color: var(--ink-2);
	}

	.stages strong {
		color: var(--ink);
	}

	.plan-head {
		display: grid;
		grid-template-columns: minmax(0, 12rem) minmax(0, 1fr);
		gap: 0 2.5rem;
		align-items: start;
	}

	.task-row {
		display: grid;
		grid-template-columns: 4rem minmax(0, 1fr) 8rem 9rem 4.5rem;
		gap: 0.5rem;
		align-items: center;
		padding-block: 0.6rem;
		border-top: 1px solid var(--rule-faint);
	}

	.task-row .details {
		grid-column: 2 / 5;
	}

	.task-row .error {
		grid-column: 1 / -1;
	}

	.done-box {
		display: flex;
		gap: 0.4rem;
		align-items: center;
		font-size: var(--t-sm);
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}

	.done-box .tn {
		color: var(--ink-2);
	}

	.pair-row {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr) 4.5rem;
		gap: 0.5rem;
		align-items: center;
		margin-top: 0.5rem;
	}

	.pair-row .error {
		grid-column: 1 / -1;
	}

	.pair-row .linkish {
		justify-self: start;
	}

	.doc-row {
		display: grid;
		gap: 0.5rem;
		margin-top: 1.25rem;
		padding-top: 1rem;
		border-top: 1px solid var(--rule);
	}

	.doc-title {
		font-weight: 650;
	}

	.doc-actions,
	.doc-add {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem 1.25rem;
	}

	.doc-add {
		margin-top: 1rem;
	}

	@media (max-width: 68rem) {
		.kinds {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
	}

	@media (max-width: 52rem) {
		.kinds {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}

	@media (max-width: 44rem) {
		.pair-row {
			grid-template-columns: minmax(0, 1fr);
		}

		.plan-head {
			grid-template-columns: minmax(0, 1fr);
		}

		.task-row {
			grid-template-columns: minmax(0, 1fr);
		}

		.task-row .details {
			grid-column: auto;
		}
	}
</style>
