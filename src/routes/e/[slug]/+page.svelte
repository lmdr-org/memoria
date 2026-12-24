<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import SheetHead from '#lib/components/SheetHead.svelte';
	import Section from '#lib/components/Section.svelte';
	import State from '#lib/components/State.svelte';
	import EnvTable from '#lib/components/EnvTable.svelte';
	import Steps from '#lib/components/Steps.svelte';
	import Pitfalls from '#lib/components/Pitfalls.svelte';
	import Rules from '#lib/components/Rules.svelte';
	import SkillFiles from '#lib/components/SkillFiles.svelte';
	import History from '#lib/components/History.svelte';
	import SignOff from '#lib/components/SignOff.svelte';
	import TaskList from '#lib/components/TaskList.svelte';
	import { copyable } from '#lib/copy.ts';
	import { diagrams } from '#lib/diagrams.ts';
	import {
		ABOUT_LABELS,
		KIND_LABELS,
		LANG_NAMES,
		SHEET_WORDS,
		STAGE_LABELS,
		TRANSLATION_LANGS,
		cap,
		counted,
		langAttr,
		shortHash,
		type Lang
	} from '#lib/entry.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const r = $derived(data.revision);
	const changed = $derived(new Set(data.changed));
	const kind = $derived(data.kind);
	// The datasheet's own headings follow the language it is read in.
	const words = $derived(SHEET_WORDS[data.lang]);
	const fr = $derived(TRANSLATION_LANGS[0]);
	const translated = $derived(data.lang !== 'en');
	// The same sheet in another language: same revision, same anchor.
	const langHref = (l: Lang) => {
		// A plain value built per call, not reactive state.
		// eslint-disable-next-line svelte/prefer-svelte-reactivity
		const p = new URLSearchParams(page.url.search);
		p.set('lang', l);
		return `?${p}`;
	};
	const translateHref = $derived(`/e/${data.slug}/translate/${fr}`);

	// Sections are numbered in order of appearance, so references like "2.3" stay stable.
	const sections = $derived.by(() => {
		const list: { id: string; title: string }[] = [];
		if (kind === 'article' && data.article) {
			for (const x of data.article.parts) list.push({ id: `s-${x.id}`, title: x.title });
		} else if (kind === 'plan' && data.plan) {
			if (data.plan.tasks.length || canTick) list.push({ id: 'tasks', title: 'Tasks' });
			for (const x of data.article?.parts ?? []) list.push({ id: `s-${x.id}`, title: x.title });
		} else if (kind === 'recipe') {
			list.push(
				{ id: 'conditions', title: 'Operating conditions' },
				{ id: 'procedure', title: 'Procedure' }
			);
			if (data.verify) list.push({ id: 'verification', title: 'Verification' });
			if (data.pitfalls.length) list.push({ id: 'pitfalls', title: 'Pitfalls' });
			if (data.notes) list.push({ id: 'notes', title: 'Notes' });
		} else if (kind === 'datasheet') {
			list.push({ id: 'facts', title: words.facts });
			if (data.environment.length) list.push({ id: 'stack', title: words.stack });
			if (hasRelations) list.push({ id: 'relations', title: words.relations });
			if (data.codeMap.length) list.push({ id: 'code-map', title: words.codeMap });
			if (data.glossary.length) list.push({ id: 'glossary', title: words.glossary });
			for (const x of data.docSections) list.push({ id: `s-${x.id}`, title: x.title });
			if (data.members.length) list.push({ id: 'members', title: words.members });
		} else if (kind === 'standard') {
			list.push({ id: 'scope', title: 'Scope' }, { id: 'rules', title: 'Rules' });
			if (data.examples) list.push({ id: 'examples', title: 'Examples' });
			if (data.notes) list.push({ id: 'notes', title: 'Rationale and exceptions' });
		} else {
			list.push(
				{ id: 'trigger', title: 'When to use it' },
				{ id: 'instructions', title: 'Instructions' }
			);
			if (data.verify) list.push({ id: 'verification', title: 'Verification' });
			if (data.files.length) list.push({ id: 'files', title: 'Files' });
			if (data.pitfalls.length) list.push({ id: 'pitfalls', title: 'Pitfalls' });
			if (data.notes) list.push({ id: 'notes', title: 'Notes' });
		}
		// Local mode: the history is git's, not the index's.
		if (!data.file) list.push({ id: 'history', title: 'Revision history' });
		return list.map((s, i) => ({ ...s, num: String(i + 1) }));
	});
	const num = (id: string) => sections.find((s) => s.id === id)?.num ?? '';
	const canTick = $derived(!!data.user || !!data.local);
	const rel = $derived(data.relations);
	const hasRelations = $derived(
		!!rel && (!!rel.partOf || !!rel.uses.length || !!rel.usedBy.length || !!rel.madeOf.length)
	);
	const openTasks = $derived(data.plan?.tasks.filter((t) => !t.done) ?? []);
	const doneTasks = $derived(data.plan?.tasks.filter((t) => t.done) ?? []);
	// The add form keeps what was typed when the server refused it.
	let addText = $state('');
	let addWho = $state('');
	let addProject = $state('');
	let addDetails = $state('');
	$effect(() => {
		if (form && 'draft' in form && form.draft) {
			addText = form.draft.text;
			addWho = form.draft.who;
			addProject = form.draft.project;
			addDetails = form.draft.details;
		}
	});
	const quorumLeft = $derived(Math.max(0, data.quorum - data.approvals));
	const appliesEverywhere = $derived(data.tags.includes('all'));
	// A project's members, grouped the way people look for them.
	const memberGroups = $derived(
		[
			{ label: words.groups.plans, rows: data.members.filter((m) => m.kind === 'plan') },
			{ label: words.groups.articles, rows: data.members.filter((m) => m.kind === 'article') },
			{
				label: words.groups.features,
				rows: data.members.filter((m) => m.kind === 'datasheet' && m.about !== 'domain')
			},
			{
				label: words.groups.domains,
				rows: data.members.filter((m) => m.kind === 'datasheet' && m.about === 'domain')
			},
			{ label: words.groups.standards, rows: data.members.filter((m) => m.kind === 'standard') },
			{ label: words.groups.recipes, rows: data.members.filter((m) => m.kind === 'recipe') },
			{ label: words.groups.skills, rows: data.members.filter((m) => m.kind === 'skill') }
		].filter((g) => g.rows.length)
	);
</script>

<svelte:head>
	<title>{data.title} · {data.instance.name}</title>
	<meta name="description" content={data.summary} />
	{#if data.served}<link rel="alternate" type="text/markdown" href="/e/{data.slug}.md" />{/if}
	{#if data.langs.length}
		<link rel="alternate" hreflang="en" href="/e/{data.slug}?lang=en" />
		{#each data.langs as l (l)}<link
				rel="alternate"
				hreflang={l}
				href="/e/{data.slug}?lang={l}"
			/>{/each}
	{/if}
	{#if data.state !== 'reviewed'}<meta name="robots" content="noindex" />{/if}
</svelte:head>

<SheetHead
	title={data.title}
	summary={data.summary}
	tags={data.tags}
	partno={data.slug}
	lang={langAttr(data.lang)}
>
	{#snippet docline()}
		<span class="kind">
			{kind === 'datasheet' && data.about
				? `${ABOUT_LABELS[data.about].one} datasheet`
				: KIND_LABELS[kind].one}
		</span>
		{#if data.plan}
			{#if data.plan.target}· <span class="mono nowrap">{data.plan.target}</span>{/if}
			{#if data.plan.stage}· <span class="stage-word">
					{STAGE_LABELS[data.plan.stage].one}
				</span>{/if}
		{/if}
		{#if data.project && data.project.slug !== data.slug}· of
			<a href="/e/{data.project.slug}">{data.project.title ?? data.project.slug}</a>{/if}
		·
		<a href="/s/{data.space.slug}">{data.space.name}</a>
		·
		{#if data.file}
			<code class="file">{data.file}</code>
		{:else}
			<span class="nowrap">r{r.number} · {r.date}</span>
			<span class="nowrap">· <State state={data.state} /></span>
		{/if}
		{#if !data.demo && (kind === 'article' || kind === 'plan')}· <a
				href={translated ? translateHref : `/e/${data.slug}/edit`}
			>
				Edit
			</a>{/if}
		{#if kind === 'datasheet' && data.about === 'project'}· <a href="/graph/{data.slug}">
				Graph
			</a>{/if}
	{/snippet}
	{#snippet side()}
		{#if data.langs.length}
			<nav class="langs" aria-label="Language">
				{#each ['en', ...data.langs] as Lang[] as l (l)}
					<a
						href={langHref(l)}
						hreflang={l}
						lang={l}
						aria-current={data.lang === l ? 'true' : undefined}
					>
						{LANG_NAMES[l].native}
					</a>
				{/each}
			</nav>
		{/if}
	{/snippet}
</SheetHead>

{#if data.translation?.behind}
	<div class="notice" lang={data.lang}>
		<span class="state">Traduction</span>
		<p>
			Cette traduction suit {data.translation.from
				? `la r${data.translation.from.number}`
				: 'une version antérieure'} ; le texte anglais a changé depuis.
			<a href={langHref('en')} hreflang="en">Lire l’original</a> ou
			<a href={translateHref}>mettre la traduction à jour</a>.
		</p>
	</div>
{:else if data.translatable && data.asked !== 'en' && !translated}
	<div class="notice" lang={data.asked}>
		<span class="state">{LANG_NAMES[data.asked].native}</span>
		<p>
			Pas encore de version française : voici l’original anglais.
			<a href={translateHref}>Traduire cette fiche</a>.
		</p>
	</div>
{/if}

{#if data.file && data.saved}
	<p class="flash ok" role="status">
		Saved to <code>{data.saved}</code>. Commit it with your change: it is reviewed in git, with the
		code.
	</p>
{/if}

{#if data.state === 'preview' || data.state === 'objected'}
	<div class="notice spot">
		<State state={data.state} />
		<p>
			This {KIND_LABELS[kind].one.toLowerCase()} is in review: {data.approvals} of {data.quorum} approvals
			from {data.approversLabel}{#if data.objections},
				{counted(data.objections, 'objection')}{/if}. Agents are not served it until it is approved.
			<a href="/r/{r.id}">Review r{r.number}</a>
		</p>
	</div>
{:else if data.state === 'unreviewed'}
	<div class="notice spot">
		<State state="unreviewed" />
		<p>
			This revision is live for people but nobody has reviewed it yet.
			{#if data.agentsGet}Agents still get the reviewed <a
					href="/e/{data.slug}?rev={data.agentsGet.number}"
				>
					r{data.agentsGet.number}
				</a>.{:else}Agents get nothing from this entry until a revision is reviewed.{/if}
			<a href="/r/{r.id}">Review r{r.number}</a>
		</p>
	</div>
{:else if data.state === 'pending'}
	<div class="notice spot">
		<State state="pending" />
		<p>
			This is a proposed edit. People read <a href="/e/{data.slug}">
				r{data.current?.number}
			</a>{#if data.agentsGet}, agents get r{data.agentsGet.number}{/if}.
			<a href="/r/{r.id}">Review r{r.number}</a>
		</p>
	</div>
{:else if data.state === 'suspended'}
	<div class="notice spot">
		<State state="suspended" />
		<p>
			Someone reported this entry. Agents are not served it until an admin has checked the report.
		</p>
	</div>
{:else if data.state !== 'reviewed'}
	<div class="notice">
		<State state={data.state} />
		<p>
			This is r{r.number}, kept for the record.
			{#if data.current}The current revision is <a href="/e/{data.slug}">
					r{data.current.number}
				</a>.{/if}
		</p>
	</div>
{/if}

{#if (data.state === 'reviewed' || data.state === 'unreviewed') && data.pending.length}
	<div class="notice">
		<span class="state">Edit proposed</span>
		<p>
			{#each data.pending as p, i (p.id)}{i ? '; ' : ''}<a href="/r/{p.id}">r{p.number}</a> by
				<a href="/u/{p.author}">@{p.author}</a>{/each}
			{data.pending.length > 1 ? 'are' : 'is'} in review.
		</p>
	</div>
{/if}

{#if form?.reported}<p class="flash ok" role="status">{form.reported}</p>{/if}

<div class="sheet">
	<div class="body" lang={langAttr(data.lang)} {@attach copyable} {@attach diagrams(r.hash)}>
		{#if kind === 'article' && data.article}
			{#if data.article.lead}
				<div class="part-section lead-section" class:changed={changed.has('body')}>
					<div class="prose lead">{@html data.article.lead}</div>
				</div>
			{/if}
			{#each data.article.parts as x (x.id)}
				<Section id="s-{x.id}" num={num(`s-${x.id}`)} title={x.title}>
					<div class="prose">{@html x.html}</div>
				</Section>
			{/each}
		{:else if kind === 'plan' && data.plan}
			{#if data.article?.lead}
				<div class="part-section lead-section" class:changed={changed.has('body')}>
					<div class="prose lead">{@html data.article.lead}</div>
				</div>
			{/if}
			{#if data.plan.tasks.length || canTick}
				<Section
					id="tasks"
					num={num('tasks')}
					title="Tasks"
					changed={changed.has('tasks')}
					aux={data.plan.tasks.length
						? `${data.plan.done} of ${data.plan.tasks.length} done`
						: undefined}
				>
					{#if form && 'taskError' in form && form.taskError}<p class="flash error" role="alert">
							{form.taskError}
						</p>{:else if form && 'task' in form && form.task}<p class="flash ok" role="status">
							{form.task.said}
						</p>{/if}
					{#if openTasks.length}
						<TaskList
							plan={data.slug}
							tasks={openTasks}
							{canTick}
							me={data.user?.handle ?? null}
							here={data.project?.slug ?? null}
						/>
					{:else if data.plan.tasks.length}
						<p class="muted">Every task is done.</p>
					{/if}
					{#if canTick && r.status === 'current'}
						<details class="add-task" open={!!(form && 'draft' in form && form.draft)}>
							<summary>Add a task</summary>
							<form method="POST" action="?/task" use:enhance>
								<input type="hidden" name="plan" value={data.slug} />
								<label class="label" for="add-text">What to do</label>
								<input id="add-text" name="text" required minlength="3" bind:value={addText} />
								<div class="add-row">
									<div>
										<label class="label" for="add-who">Who</label>
										<input
											id="add-who"
											name="who"
											placeholder="agent, or a handle"
											bind:value={addWho}
										/>
									</div>
									<div>
										<label class="label" for="add-project">Project</label>
										<input
											id="add-project"
											name="project"
											placeholder={data.project?.slug ?? 'project-slug'}
											bind:value={addProject}
										/>
									</div>
								</div>
								<label class="label" for="add-details">Details</label>
								<textarea
									id="add-details"
									name="details"
									rows="4"
									class="mono"
									placeholder="The commands to run, the entries to create. Never a secret's value."
									bind:value={addDetails}></textarea>
								<p class="hint">
									A new task is text: agents get it once the plan is reviewed. Ticks reach them at
									once.
								</p>
								<button class="button" type="submit">Add the task</button>
							</form>
						</details>
					{/if}
					{#if doneTasks.length}
						<details class="done-tasks">
							<summary>{cap(counted(doneTasks.length, 'task'))} done</summary>
							<TaskList plan={data.slug} tasks={doneTasks} {canTick} />
						</details>
					{/if}
				</Section>
			{/if}
			{#each data.article?.parts ?? [] as x (x.id)}
				<Section id="s-{x.id}" num={num(`s-${x.id}`)} title={x.title}>
					<div class="prose">{@html x.html}</div>
				</Section>
			{/each}
		{:else if kind === 'datasheet'}
			<Section
				id="facts"
				num={num('facts')}
				title={words.facts}
				changed={changed.has('facts')}
				aux={words.factsAux}
			>
				<ul class="facts">
					{#each data.facts as f, i (i)}<li>{@html f}</li>{/each}
				</ul>
			</Section>
			{#if data.environment.length}
				<Section
					id="stack"
					num={num('stack')}
					title={words.stack}
					changed={changed.has('environment')}
				>
					<EnvTable rows={data.environment} verifiedOn={null} showVerified={false} />
				</Section>
			{/if}
			{#if rel && hasRelations}
				<Section
					id="relations"
					num={num('relations')}
					title={words.relations}
					changed={changed.has('uses') || changed.has('partOf')}
				>
					{#if rel.partOf}
						<p class="part-of">
							{words.partOf}
							<a href="/e/{rel.partOf.slug}">{rel.partOf.title ?? rel.partOf.slug}</a>.
						</p>
					{/if}
					{#each [{ label: words.uses, rows: rel.uses }, { label: words.usedBy, rows: rel.usedBy }, { label: words.madeOf, rows: rel.madeOf }].filter((g) => g.rows.length) as g (g.label)}
						<h3 class="group">{g.label}</h3>
						<div class="table-scroll">
							<table class="spec stack codemap relations">
								<thead>
									<tr><th scope="col">{words.project}</th><th scope="col">{words.whatFor}</th></tr>
								</thead>
								<tbody>
									{#each g.rows as x (x.slug)}
										<tr>
											<td>
												{#if x.title}<a href="/e/{x.slug}">{x.title}</a>{:else}<span
														class="mono muted"
													>
														{x.slug}
													</span>{/if}
											</td><td data-label={x.note ? words.whatFor : undefined}>{x.note}</td>
										</tr>
									{/each}
								</tbody>
							</table>
						</div>
					{/each}
					<p class="muted graph-link"><a href="/graph/{data.slug}">See it as a graph</a></p>
				</Section>
			{/if}
			{#if data.codeMap.length}
				<Section
					id="code-map"
					num={num('code-map')}
					title={words.codeMap}
					changed={changed.has('codeMap')}
					aux={words.codeMapAux}
				>
					<div class="table-scroll">
						<table class="spec stack codemap">
							<thead>
								<tr><th scope="col">{words.path}</th><th scope="col">{words.holds}</th></tr>
							</thead>
							<tbody>
								{#each data.codeMap as c (c.path)}
									<tr>
										<td><code>{c.path}</code></td><td data-label={c.note ? words.holds : undefined}>
											{c.note}
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				</Section>
			{/if}
			{#if data.glossary.length}
				<Section
					id="glossary"
					num={num('glossary')}
					title={words.glossary}
					changed={changed.has('glossary')}
					aux={words.terms(data.glossary.length)}
				>
					<dl class="glossary">
						{#each data.glossary as t (t.term)}<dt>{t.term}</dt>
							<dd>{@html t.html}</dd>{/each}
					</dl>
				</Section>
			{/if}
			{#each data.docSections as x (x.id)}
				<Section
					id="s-{x.id}"
					num={num(`s-${x.id}`)}
					title={x.title}
					changed={changed.has('sections')}
					aux="{x.tokens.toLocaleString('en')} tokens"
				>
					<div class="prose">{@html x.html}</div>
				</Section>
			{/each}
			{#if memberGroups.length}
				<Section id="members" num={num('members')} title={words.members}>
					{#each memberGroups as g (g.label)}
						<h3 class="group">{g.label}</h3>
						<ul class="members">
							{#each g.rows as m (m.slug)}
								<li lang={m.lang === data.lang ? undefined : m.lang}>
									<a href="/e/{m.slug}">{m.title}</a>
									{#if m.kind === 'plan'}<span class="plan-state">
											{[
												m.target,
												m.stage ? STAGE_LABELS[m.stage].one : '',
												`${m.total - m.open} of ${m.total} done`
											]
												.filter(Boolean)
												.join(' · ')}
										</span>{/if}
									<span class="muted">{m.summary}</span>
								</li>
							{/each}
						</ul>
					{/each}
				</Section>
			{/if}
		{:else if kind === 'recipe'}
			<Section
				id="conditions"
				num={num('conditions')}
				title="Operating conditions"
				changed={changed.has('environment')}
			>
				<EnvTable rows={data.environment} verifiedOn={data.verifiedOn} />
			</Section>
			<Section
				id="procedure"
				num={num('procedure')}
				title="Procedure"
				changed={changed.has('steps')}
			>
				<Steps
					section={num('procedure')}
					intro={data.steps.intro}
					items={data.steps.items}
					outro={data.steps.outro}
					storageKey="memoria:steps:{data.slug}:{shortHash(r.hash)}"
				/>
			</Section>
		{:else if kind === 'standard'}
			<Section
				id="scope"
				num={num('scope')}
				title="Scope"
				changed={changed.has('environment') || changed.has('tags')}
			>
				<p class="scope">
					{#if appliesEverywhere}
						Applies to every project: it is tagged <code>all</code>.
					{:else}
						Applies to projects whose stack includes
						{#each data.tags as t, i (t)}{i ? (i === data.tags.length - 1 ? ' or ' : ', ') : ''}<a
								href="/?tag={t}"
							>
								<code>{t}</code>
							</a>{/each}.
					{/if}
					Agents receive it through <code>standards</code>.
				</p>
				{#if data.environment.length}<EnvTable
						rows={data.environment}
						verifiedOn={null}
						showVerified={false}
					/>{/if}
			</Section>
			<Section
				id="rules"
				num={num('rules')}
				title="Rules"
				changed={changed.has('rules')}
				aux={counted(data.rules.length, 'rule')}
			>
				<Rules rules={data.rules} />
			</Section>
			{#if data.examples}
				<Section
					id="examples"
					num={num('examples')}
					title="Examples"
					changed={changed.has('examples')}
				>
					<div class="prose">{@html data.examples}</div>
				</Section>
			{/if}
		{:else if kind === 'skill'}
			<Section
				id="trigger"
				num={num('trigger')}
				title="When to use it"
				changed={changed.has('trigger') || changed.has('environment')}
			>
				<p class="trigger">{@html data.trigger}</p>
				{#if data.environment.length}<EnvTable
						rows={data.environment}
						verifiedOn={data.verifiedOn}
					/>{/if}
			</Section>
			<Section
				id="instructions"
				num={num('instructions')}
				title="Instructions"
				changed={changed.has('steps')}
			>
				<Steps
					section={num('instructions')}
					intro={data.steps.intro}
					items={data.steps.items}
					outro={data.steps.outro}
					storageKey="memoria:steps:{data.slug}:{shortHash(r.hash)}"
				/>
			</Section>
		{/if}

		{#if kind !== 'standard' && data.verify}
			<Section
				id="verification"
				num={num('verification')}
				title="Verification"
				changed={changed.has('verify')}
			>
				<div class="prose">{@html data.verify}</div>
			</Section>
		{/if}

		{#if kind === 'skill' && data.files.length}
			<Section
				id="files"
				num={num('files')}
				title="Files"
				changed={changed.has('files')}
				aux="shipped next to SKILL.md"
			>
				<SkillFiles
					slug={data.slug}
					files={data.files}
					served={data.agentsGet?.number === r.number}
				/>
			</Section>
		{/if}

		{#if kind !== 'standard' && data.pitfalls.length}
			<Section
				id="pitfalls"
				num={num('pitfalls')}
				title="Pitfalls"
				changed={changed.has('pitfalls')}
			>
				<Pitfalls section={num('pitfalls')} items={data.pitfalls} />
			</Section>
		{/if}

		{#if data.notes}
			<Section
				id="notes"
				num={num('notes')}
				title={kind === 'standard' ? 'Rationale and exceptions' : 'Notes'}
				changed={changed.has('notes')}
			>
				<div class="prose">{@html data.notes}</div>
			</Section>
		{/if}

		{#if !data.file}
			<Section
				id="history"
				num={num('history')}
				title="Revision history"
				lang={translated ? 'en' : undefined}
			>
				<History slug={data.slug} rows={data.history} current={r.number} />
			</Section>
		{/if}

		<SignOff
			lang={translated ? 'en' : undefined}
			slug={data.slug}
			number={r.number}
			hash={r.hash}
			author={r.author}
			reviewers={data.reviewers}
			file={data.file}
			merged={data.merged}
			third={kind === 'standard'
				? { label: 'In force since', value: data.inForceSince }
				: kind === 'article' || kind === 'plan'
					? { label: 'Updated on', value: r.date }
					: { label: 'Verified on', value: data.verifiedOn }}
			date={r.date}
		/>
	</div>

	<aside aria-label="About this entry">
		<section class="info">
			<h2>Entry</h2>
			<dl>
				<dt>Type</dt>
				<dd>
					{KIND_LABELS[kind].one}{#if kind === 'datasheet' && data.about}, {ABOUT_LABELS[
							data.about
						].one.toLowerCase()}{/if}
				</dd>
				{#if data.project && data.project.slug !== data.slug}
					<dt>Project</dt>
					<dd><a href="/e/{data.project.slug}">{data.project.title ?? data.project.slug}</a></dd>
				{/if}
				<dt>Space</dt>
				<dd><a href="/s/{data.space.slug}">{data.space.name}</a></dd>
				{#if data.file}
					<dt>File</dt>
					<dd><code class="bare">{data.file}</code></dd>
				{:else}
					<dt>Revision</dt>
					<dd>r{r.number} of {data.history.length}</dd>
					<dt>State</dt>
					<dd><State state={data.state} /></dd>
				{/if}
				<dt>Size</dt>
				<dd>{r.tokens.toLocaleString('en')} tokens</dd>
				<dt>SHA-256</dt>
				<dd><code class="bare" title={r.hash}>{shortHash(r.hash)}</code></dd>
				<dt>Reviewed by</dt>
				<dd>
					{#if data.file}
						<span class="muted">the repository’s reviewers</span>
					{:else if data.reviewers.length}
						{#each data.reviewers as h, i (h)}{i ? ', ' : ''}<a href="/u/{h}">@{h}</a>{/each}
					{:else if data.awaiting}
						{quorumLeft} more approval{quorumLeft === 1 ? '' : 's'} needed
					{:else}
						<span class="muted">nobody</span>
					{/if}
				</dd>
			</dl>
		</section>

		<section class="info">
			<h2>For agents</h2>
			{#if data.agentsGet}
				<ul>
					{#if kind === 'datasheet' && data.about === 'project'}
						<li class="machine">
							<code>context</code>
							<a href="/context.md?project={data.slug}">Open</a>
						</li>
					{/if}
					<li class="machine">
						<code>GET /e/{data.slug}.md</code> <a href="/e/{data.slug}.md">Open</a>
					</li>
					{#if kind === 'skill'}
						<li class="machine">
							<code>SKILL.md</code> <a href="/e/{data.slug}/SKILL.md">Open</a>
						</li>
						<li class="machine">
							<code>{data.slug}.zip</code> <a href="/e/{data.slug}/skill.zip" download>Download</a>
						</li>
					{:else if kind === 'plan'}
						<li>Its open tasks are in <code>context</code> and <code>todo</code>.</li>
					{:else if kind === 'standard'}
						<li>
							Included in <code>standards</code>
							{appliesEverywhere ? 'for every project' : `for ${data.tags.join(', ')}`}.
						</li>
					{/if}
				</ul>
				{#if data.agentsGet.number !== r.number}<p>
						Agents get r{data.agentsGet.number}, the latest reviewed revision.
					</p>{/if}
			{:else}
				<p>Not served. Agents only get reviewed revisions of entries that are not suspended.</p>
			{/if}
		</section>

		{#if data.backlinks.length}
			<section class="info">
				<h2>Linked from</h2>
				<ul>
					{#each data.backlinks as b (b.slug)}<li><a href="/e/{b.slug}">{b.title}</a></li>{/each}
				</ul>
			</section>
		{/if}

		<nav class="info toc" aria-label="On this sheet">
			<h2>On this sheet</h2>
			<ol>
				{#each sections as s (s.id)}
					<li><a href="#{s.id}"><span class="toc-num">{s.num}</span>{s.title}</a></li>
				{/each}
			</ol>
			{#if data.previous && changed.size}
				<p>Bars in the margin mark what r{r.number} changed from r{data.previous.number}.</p>
			{/if}
		</nav>

		<section class="info">
			<h2>{data.demo ? 'Source' : 'Contribute'}</h2>
			<ul>
				{#if !data.demo}
					<li>
						<a href="/e/{data.slug}/edit">Edit this {KIND_LABELS[kind].one.toLowerCase()}</a>
					</li>
				{/if}
				{#if data.translatable && !data.demo}
					<li>
						<a href={translateHref}>
							{data.langs.includes(fr) ? 'Edit' : 'Write'} the {LANG_NAMES[fr].english} translation
						</a>
					</li>
				{/if}
				<li>
					<a href="/e/{data.slug}/source.md" download="{data.slug}.md">
						Download its Markdown source
					</a>
				</li>
				{#each data.langs as l (l)}
					<li>
						<a href="/e/{data.slug}/source.md?lang={l}" download="{data.slug}.{l}.md">
							Download the {LANG_NAMES[l].english} source
						</a>
					</li>
				{/each}
				{#if data.awaiting}<li>
						<a href="/r/{r.id}">
							{data.viewerCanApprove ? 'Review' : 'See the review of'} this revision
						</a>
					</li>{/if}
				{#if data.current && !data.file && !data.demo}
					<li>
						<details class="report" open={!!form?.reportError}>
							<summary>Report a problem</summary>
							<form method="POST" action="?/report" use:enhance>
								<label for="reason" class="visually-hidden">What is wrong</label>
								<textarea
									id="reason"
									name="reason"
									rows="4"
									required
									minlength="10"
									placeholder="What is wrong, and how you found out"
									aria-invalid={form?.reportError ? 'true' : undefined}
									aria-describedby={form?.reportError ? 'reason-error' : undefined}
									>{form?.reason ?? ''}</textarea
								>
								{#if form?.reportError}<p class="error" id="reason-error">
										{form.reportError}
									</p>{/if}
								<button class="button" type="submit">Send report</button>
							</form>
						</details>
					</li>
				{/if}
			</ul>
		</section>
	</aside>
</div>

<style>
	/* The languages the sheet reads in, set like the masthead's nav. */
	.langs {
		display: flex;
		justify-content: flex-end;
		gap: 1rem;
		margin-top: 0.6rem;
		font-size: var(--t-sm);
	}

	.langs a {
		color: var(--ink-2);
		text-decoration: none;
		padding-block: 0.15rem;
		border-bottom: 1px solid transparent;
	}

	.langs a:hover {
		color: var(--ink);
	}

	.langs a[aria-current] {
		color: var(--ink);
		font-weight: 650;
		border-bottom-color: var(--ink);
	}

	.bare {
		background: none;
		padding: 0;
		font-size: 0.8125rem;
	}

	/* An article opens on its lead, unnumbered, a step larger than its sections. */
	.lead-section {
		padding-top: 2.25rem;
	}

	.lead {
		font-size: 1.125rem;
		line-height: 1.6;
	}

	.scope,
	.trigger {
		max-width: var(--measure);
		font-size: var(--t-body);
		line-height: 1.6;
		margin-bottom: 1rem;
	}

	.trigger {
		font-weight: 600;
	}

	.report summary {
		list-style: none;
		cursor: pointer;
		text-decoration: underline;
		text-decoration-color: var(--rule);
		text-underline-offset: 0.2em;
	}

	.report summary::-webkit-details-marker {
		display: none;
	}

	.report summary:hover {
		text-decoration-color: var(--spot);
	}

	.report form {
		display: grid;
		gap: 0.6rem;
		margin-top: 0.75rem;
	}

	.report textarea {
		font-family: var(--sans);
		font-size: var(--t-sm);
		min-height: 5rem;
	}

	.report .error {
		color: var(--spot-text);
		font-weight: 600;
		padding: 0;
	}

	.report .button {
		justify-self: start;
	}

	.file {
		font-size: 0.8125rem;
		overflow-wrap: anywhere;
	}

	.facts {
		display: grid;
		gap: 0.5rem;
		max-width: var(--measure);
		padding-left: 1.25rem;
		list-style: square;
	}

	.facts li::marker {
		color: var(--spot);
	}

	.codemap code {
		font-size: 0.8125rem;
		overflow-wrap: anywhere;
	}

	.codemap td:last-child {
		color: var(--ink-2);
	}

	.glossary {
		display: grid;
		grid-template-columns: minmax(8rem, max-content) minmax(0, 1fr);
		max-width: var(--measure);
		border-top: 1px solid var(--ink);
	}

	.glossary dt,
	.glossary dd {
		padding-block: 0.6rem;
		border-bottom: 1px solid var(--rule);
	}

	.glossary dt {
		padding-right: 1.5rem;
		font-weight: 650;
	}

	.glossary dd {
		margin: 0;
		color: var(--ink-2);
	}

	.group {
		margin-top: 1.25rem;
		font-size: var(--t-sm);
		font-weight: 650;
	}

	.group:first-child {
		margin-top: 0;
	}

	.members {
		display: grid;
		gap: 0.4rem;
		margin-top: 0.4rem;
		padding: 0;
		list-style: none;
		max-width: var(--measure);
	}

	.members a {
		font-weight: 600;
	}

	.members .muted {
		font-size: var(--t-sm);
	}

	.plan-state,
	.stage-word {
		margin-left: 0.5rem;
		font-size: var(--t-xs);
		font-weight: 700;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		font-variation-settings: 'wdth' 88;
		color: var(--ink-2);
	}

	.stage-word {
		margin-left: 0;
		color: var(--ink);
	}

	.part-of {
		margin-top: 0.25rem;
	}

	/* Uses and Used by line up, one table under the other. */
	.relations {
		table-layout: fixed;
	}

	.relations th:first-child {
		width: 45%;
	}

	.graph-link {
		margin-top: 1rem;
		font-size: var(--t-sm);
	}

	.add-task,
	.done-tasks {
		margin-top: 1.25rem;
		padding-top: 0.75rem;
		border-top: 1px solid var(--rule);
		max-width: var(--measure);
	}

	.add-task summary,
	.done-tasks summary {
		font-size: var(--t-sm);
		font-weight: 600;
		cursor: pointer;
	}

	.add-task form {
		display: grid;
		gap: 0.4rem;
		margin-top: 0.75rem;
	}

	.add-task .label {
		margin-top: 0.5rem;
		font-size: var(--t-xs);
		font-weight: 650;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		font-variation-settings: 'wdth' 88;
		color: var(--ink-2);
	}

	.add-row {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 1rem;
	}

	.add-row > div {
		display: grid;
		gap: 0.4rem;
	}

	.add-task .hint {
		font-size: var(--t-sm);
		color: var(--ink-3);
	}

	.add-task button {
		justify-self: start;
		margin-top: 0.25rem;
	}

	@media (max-width: 44rem) {
		.langs {
			justify-content: flex-start;
		}

		.glossary {
			grid-template-columns: minmax(0, 1fr);
		}

		.glossary dt {
			padding-bottom: 0;
			border-bottom: 0;
		}
	}
</style>
