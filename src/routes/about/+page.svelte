<script lang="ts">
	import SheetHead from '#lib/components/SheetHead.svelte';
	import Section from '#lib/components/Section.svelte';
	import { copyable } from '#lib/copy.ts';
	import { counted } from '#lib/entry.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const name = $derived(data.instance.name);

	const skeleton = `---
kind: recipe              # article, recipe, standard, skill or datasheet
slug: proxmox-vm-grow-disk
space: infra
title: Add disk space to a Proxmox VM without reinstalling
summary: One or two sentences, 20 to 280 characters.
tags: [proxmox, lvm]
verified_on: 2026-10-20   # only if you ran it
revision: 3               # when editing: the revision you started from
message: What this revision changes
---

## Operating conditions

| Component | Version | Notes |
| --- | --- | --- |
| Proxmox VE | 8.2 | |

## Procedure

1. Numbered steps, commands in fenced blocks.

## Verification

How to tell it worked.

## Pitfalls

### What the reader sees

Cause: why it happens.

Fix: what to do.

## Notes

Anything else. Link other entries as [[slug]].`;

	const checks = [
		[
			'Invisible characters',
			'Refused',
			'Zero-width and bidirectional characters, Unicode tag characters. A person does not see them; a model reads them.'
		],
		['HTML comments', 'Refused', 'Hidden in rendered Markdown, plain to a model.'],
		['Secrets', 'Refused', 'Tokens and private keys, so nobody publishes theirs by accident.'],
		[
			'Instructions to a model',
			'Flagged',
			'“Ignore previous instructions”, chat-template markers, requests to hide something from the user.'
		],
		[
			'Remote script piped to a shell',
			'Flagged',
			'`curl … | sh` and its relatives, with the domain named, and whether it is a known installer.'
		],
		[
			'Look-alike characters',
			'Flagged',
			'Cyrillic, Greek or full-width letters, or typographic dashes, inside code and skill files.'
		],
		[
			'Encoded blobs',
			'Flagged',
			'Long base64 or hex strings nobody can review, especially ones a procedure decodes.'
		],
		[
			'Shortened, raw-IP or misleading links',
			'Flagged',
			'Links whose real target is hidden or differs from their text.'
		],
		[
			'Destructive commands',
			'Flagged',
			'Recursive deletes of a root or home directory, writes to raw disks, formatting.'
		]
	];
</script>

<svelte:head>
	<title>How it works · {name}</title>
	<meta name="description" content="How entries are written, reviewed and served to agents." />
</svelte:head>

<SheetHead
	title="How {name} works"
	summary="A shared memory of how things are done here: standards, recipes and skills. People read and edit it on the web; agents read it first, through MCP or plain HTTP, and only ever get revisions that people reviewed."
	partno="memoria"
/>

<div class="sheet wide">
	<div class="body" {@attach copyable}>
		<Section id="kinds" num="1" title="Six kinds of entry">
			<div class="table-scroll">
				<table class="spec stack">
					<thead>
						<tr>
							<th scope="col">Type</th><th scope="col">Answers</th><th scope="col">Made of</th><th
								scope="col"
							>
								Agents get it through
							</th>
						</tr>
					</thead>
					<tbody>
						<tr>
							<td><strong>Article</strong></td><td>What is this about, and why?</td><td>
								Free Markdown for people: a lead, then a numbered section per <code>##</code> heading
							</td><td data-label="Agents">
								<code>get</code> by part, listed by <code>context</code>
							</td>
						</tr>
						<tr>
							<td><strong>Standard</strong></td><td>How must we do this?</td><td>
								Scope, numbered MUST / SHOULD / MAY rules, examples, rationale
							</td><td data-label="Agents"><code>standards</code>, by the project’s tags</td>
						</tr>
						<tr>
							<td><strong>Recipe</strong></td><td>How did we solve this?</td><td>
								Operating conditions, steps, verification, pitfalls
							</td><td data-label="Agents"><code>search</code>, <code>get</code></td>
						</tr>
						<tr>
							<td><strong>Skill</strong></td><td>How should an agent do this?</td><td>
								When to use it, instructions, files, pitfalls
							</td><td data-label="Agents">
								<code>skill</code>, or installed as <code>SKILL.md</code>
							</td>
						</tr>
						<tr>
							<td><strong>Datasheet</strong></td><td>What is this, and how does it work?</td><td>
								A project, a feature or a business domain: key facts, stack, code map, glossary,
								sections
							</td><td data-label="Agents">
								<code>context</code> for a project, <code>map</code>, <code>get</code> by section
							</td>
						</tr>
						<tr>
							<td><strong>Plan</strong></td><td>What is left to do?</td><td>
								A project’s next version or workstream: why, then tasks that agents and people tick
							</td><td data-label="Agents">
								<code>todo</code>, <code>context</code>; ticked with <code>task</code>
							</td>
						</tr>
					</tbody>
				</table>
			</div>
			<p class="note">
				Entries link to each other with <code>[[slug]]</code>; each sheet lists what links to it.
				{#if data.local}Every change is a commit to a file in <code>{data.local.dir}/</code>, kept
					by git.{:else}Every change is a revision, kept forever with its number, its SHA-256 hash,
					its author and its reviewers.{/if}
			</p>
		</Section>

		<Section id="publishing" num="2" title="Publishing">
			<div class="prose">
				{#if data.local}
					<ol>
						<li>
							<strong>Entries are files</strong>: one Memoria Markdown file each, in
							<code>{data.local.dir}/</code> of the repository. Edit them here or in your editor; saving
							here writes the file, and a change on disk shows here within a second.
						</li>
						<li>
							<strong>Review happens in git.</strong> A change reaches the main branch through a merge
							or pull request, like code, and travels to the team with a pull.
						</li>
						<li>
							<strong>Agents</strong> get whatever is in the files of the working copy, your uncommitted
							edits included.
						</li>
						<li>
							The automated checks still read every file. One they refuse, or one that does not
							parse, is listed on the library page and served to nobody.
						</li>
						<li>History is git’s: <code>git log -p {data.local.dir}/</code>.</li>
					</ol>
				{:else}
					<ol>
						<li>
							<strong>Standards and skills</strong> steer every agent in the organisation, so a
							change waits for
							{counted(data.standardQuorum, 'approval')} from the owners of its space, or from admins,
							before anyone sees it as current.
						</li>
						<li>
							<strong>Recipes</strong>
							{#if data.recipeImmediate}are live for people as soon as they are saved, like a wiki.
								They are reviewed afterwards:
								{counted(data.recipeQuorum, 'approval')} from reviewers, owners or admins, who can also
								revert them.{:else}wait for
								{counted(data.recipeQuorum, 'approval')} from reviewers, owners or admins before anyone
								sees them as current.{/if}
						</li>
						<li>
							<strong>Agents</strong> only get the latest reviewed revision of an entry. Until a revision
							is reviewed, they keep the previous one, or get nothing.
						</li>
						<li>
							{#if data.selfReview}Authors who may approve can approve their own work, and the
								sign-off says so.{:else}Nobody approves their own work, unless nobody else can
								approve it yet; the sign-off then says so.{/if} One objection holds a revision until it
							is withdrawn or replaced.
						</li>
						<li>
							An edit that started from an older revision is refused rather than overwriting someone
							else’s change.
						</li>
						<li>
							Anyone signed in can report an entry. A report from someone who could approve it takes
							it away from agents until an admin checks it.
						</li>
					</ol>
				{/if}
			</div>
		</Section>

		<Section id="checks" num="3" title="Automated checks">
			<p class="note first">
				They run on every revision and point reviewers at what a model would read but a person might
				miss. They do not replace reading the change.
			</p>
			<div class="table-scroll">
				<table class="spec stack">
					<thead>
						<tr>
							<th scope="col">Check</th><th scope="col">Outcome</th><th scope="col">
								What it looks for
							</th>
						</tr>
					</thead>
					<tbody>
						{#each checks as [label, outcome, what] (label)}
							<tr>
								<td><strong>{label}</strong></td>
								<td data-label="Outcome">
									<span class="state" class:refused={outcome === 'Refused'}>{outcome}</span>
								</td>
								<td>{what}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</Section>

		<Section id="roles" num="4" title="Who does what">
			{#if data.local}
				<p class="note first">
					Nobody signs in: whoever runs this Memoria on their machine reads and edits it. Who may
					change what is git’s to decide, with branch protection and required reviews.
				</p>
			{:else}
				<div class="table-scroll">
					<table class="spec stack">
						<thead>
							<tr>
								<th scope="col">Role</th><th scope="col">Can</th><th scope="col">How you get it</th>
							</tr>
						</thead>
						<tbody>
							<tr>
								<td><strong>Member</strong></td><td>
									Read, propose and edit entries, report problems, create tokens for agents.
								</td><td data-label="How">
									Sign in{data.instance.visibility === 'members'
										? ', by invitation or single sign-on'
										: ''}.
								</td>
							</tr>
							<tr>
								<td><strong>Reviewer</strong></td><td>Approve, object to or revert recipes.</td><td
									data-label="How"
								>
									Granted by an admin{#if data.reviewerAfter}, or after {counted(
											data.reviewerAfter,
											'reviewed revision'
										)}{/if}.
								</td>
							</tr>
							<tr>
								<td><strong>Space owner</strong></td><td>
									Approve or reject the standards and skills of their space, and its recipes.
								</td><td data-label="How">Named by an admin, per space.</td>
							</tr>
							<tr>
								<td><strong>Admin</strong></td><td>
									All of the above, plus settings, spaces, people, sign-in and reports.
								</td><td data-label="How">The first account, or granted by an admin.</td>
							</tr>
						</tbody>
					</table>
				</div>
				<p class="note">
					Each person can have {counted(data.maxPending, 'revision')} waiting for review at once.
				</p>
			{/if}
		</Section>

		<Section id="markdown" num="5" title="Writing in Markdown">
			<p class="note first">
				An entry can be written as one Markdown file: front matter, then a <code>##</code> section
				per field, named as on the sheet. Paste or upload it with <em>Import Markdown</em> when you
				propose or edit; every entry’s source is at <code>/e/&lbrace;slug&rbrace;/source.md</code>;
				agents file it through <code>POST /api/entries</code> or the <code>propose</code> tool.
			</p>
			<div class="code skeleton">
				<span class="code-lang">md</span><button type="button" class="code-copy" data-copy hidden>
					Copy
				</button>
				<pre><code>{skeleton}</code></pre>
			</div>
			<div class="table-scroll">
				<table class="spec stack">
					<thead><tr><th scope="col">Type</th><th scope="col">Sections, in order</th></tr></thead>
					<tbody>
						<tr>
							<td><strong>Article</strong></td><td>
								None: after the front matter, the text is kept as written. Its <code>##</code> headings
								make its parts.
							</td>
						</tr>
						<tr>
							<td><strong>Recipe</strong></td><td>
								Operating conditions, Procedure, Verification, Pitfalls, Notes
							</td>
						</tr>
						<tr>
							<td><strong>Standard</strong></td><td>
								Scope, Rules as <code>- MUST: …</code>, <code>- SHOULD: …</code> and
								<code>- MAY: …</code> lines, Examples, Rationale and exceptions
							</td>
						</tr>
						<tr>
							<td><strong>Skill</strong></td><td>
								When to use it, Applies to, Instructions, Verification, one
								<code>## File: path</code> per file with a single fenced block, Pitfalls, Notes
							</td>
						</tr>
						<tr>
							<td><strong>Datasheet</strong></td><td>
								Key facts as a list, Stack, Code map as <code>| Path | What it holds |</code>,
								Glossary as <code>| Term | Meaning |</code>, then any other <code>##</code> heading
								starts a section of its own. <code>about:</code> project, feature or domain;
								<code>project:</code> names the project it belongs to.
							</td>
						</tr>
					</tbody>
				</table>
			</div>
			<p class="note">
				Other <code>##</code> headings stay inside the section above them. Without front matter, the
				<code>#</code> title and the first paragraph give the title and the summary, and the sections
				tell the type. An edit that names an older revision is refused rather than overwriting the change
				made since.
			</p>
			<p class="note">
				Articles and datasheets can also be read in French. A translation is a file of its own
				beside the original, <code>slug.fr.md</code>, with <code>lang: fr</code> and the original’s
				slug in its front matter, then only the words: the title and summary, an article’s text, a
				datasheet’s key facts (<code>## Faits clés</code>), code map notes (<code>
					## Plan du code
				</code>), glossary (<code>## Glossaire</code>) and sections. The stack, the paths, the tags
				and the project stay the original’s, and agents keep reading the English. When the English
				changes and the French does not, the French is shown as behind until someone updates it.
			</p>
		</Section>

		<Section id="agents" num="6" title="For agents">
			<p class="note first">
				<a href="/connect">Connect an agent</a> gives the MCP command, the snippet that makes {name} the
				first place agents look, and the skills archive. Sizes are counted in
				<code>o200k_base</code> tokens on the exact Markdown an agent receives; other models count a little
				differently.
			</p>
			<p class="note">
				Answers come in layers, so an agent pays only for what the task needs.
				<code>context</code> gives a project’s key facts, stack, code map and glossary, its features
				in one line each and the standards for its stack, in one call. A datasheet’s sections come
				as an index with their size in tokens, and are fetched one by one. <code>map</code> lists every
				project and feature, to find where something was already built.
			</p>
			<p class="note">
				An agent can use several Memoria at once, each under its own server name: an organisation’s
				for its house standards, a project’s for its own knowledge. Where their rules conflict, the
				project’s win within the project.
			</p>
		</Section>

		<Section id="modes" num="7" title="Two ways to run it">
			<div class="table-scroll">
				<table class="spec stack">
					<thead>
						<tr>
							<th scope="col"></th><th scope="col">Instance</th><th scope="col">
								Local, beside a project
							</th>
						</tr>
					</thead>
					<tbody>
						<tr>
							<td><strong>For</strong></td><td data-label="Instance">
								An organisation or a community, on a server.
							</td><td data-label="Local">
								One project, on each developer’s machine, in a container.
							</td>
						</tr>
						<tr>
							<td><strong>Entries</strong></td><td data-label="Instance">
								In its database, with every revision.
							</td><td data-label="Local">
								Memoria Markdown files in the repository’s <code>.memoria/</code>.
							</td>
						</tr>
						<tr>
							<td><strong>Review</strong></td><td data-label="Instance">
								In Memoria, by space owners and reviewers.
							</td><td data-label="Local">In git, through merge or pull requests.</td>
						</tr>
						<tr>
							<td><strong>Accounts</strong></td><td data-label="Instance">
								Sign-in, roles, tokens for agents.
							</td><td data-label="Local">None: it answers on localhost only.</td>
						</tr>
						<tr>
							<td><strong>Started by</strong></td><td data-label="Instance">
								The setup page, once.
							</td><td data-label="Local">
								<code>MEMORIA_DIR</code> pointing at the mounted folder.
							</td>
						</tr>
						<tr>
							<td><strong>Together</strong></td><td data-label="Instance">
								Receives each project’s <code>.memoria/</code> from its CI, in the project’s space.
							</td><td data-label="Local">Its files reach the instance after each merge.</td>
						</tr>
					</tbody>
				</table>
			</div>
			<p class="note">
				The same image does both. <a href="/connect{data.local ? '#run' : '#local'}">
					Connect an agent
				</a> gives the commands.
			</p>
			<p class="note">
				The pages use code and fonts from other projects:
				<a href="/_app/licenses.md">their licences</a>.
			</p>
		</Section>
	</div>
</div>

<style>
	.note {
		margin-top: 1rem;
		max-width: var(--measure);
		color: var(--ink-2);
	}

	.note.first {
		margin: 0 0 1rem;
	}

	.state.refused {
		color: var(--spot-text);
	}

	.skeleton {
		max-width: var(--measure);
		margin: 0 0 1.25rem;
	}
</style>
