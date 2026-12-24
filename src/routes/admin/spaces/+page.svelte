<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import { copyable } from '#lib/copy.ts';
	import Section from '#lib/components/Section.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const sync = $derived(form && 'sync' in form ? form.sync : null);
	const origin = $derived(page.url.origin);
	const install = $derived(
		[
			'mkdir -p ~/.local/bin',
			`curl -fsSL -H "Authorization: Bearer $(cat ~/.config/memoria/token)" ${origin}/connect/memoria-sync.sh -o ~/.local/bin/memoria-sync`,
			'chmod +x ~/.local/bin/memoria-sync'
		].join('\n')
	);
	// Jobs that send the repository's .memoria/ folder after each merge to its default branch.
	const send = (commit: string, source: string) => [
		'tar -c -C .memoria . | curl -fsS --data-binary @-',
		'-H "Content-Type: application/x-tar"',
		'-H "Authorization: Bearer $MEMORIA_SYNC_TOKEN"',
		`"${origin}/api/sync?space=${sync?.space}&commit=${commit}&source=${source}"`
	];
	const jobs = $derived(
		sync
			? [
					{
						forge: 'GitLab CI',
						file: '.gitlab-ci.yml',
						yaml: [
							'memoria:sync:',
							'  stage: deploy',
							'  image: alpine:3.20',
							'  rules:',
							'    - if: $CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH',
							'      changes: [.memoria/**/*]',
							'  script:',
							'    - apk add --no-cache curl',
							'    - >',
							...send('$CI_COMMIT_SHORT_SHA', '$CI_PROJECT_URL').map((l) => `      ${l}`)
						].join('\n')
					},
					{
						forge: 'GitHub Actions',
						file: '.github/workflows/memoria.yml',
						yaml: [
							'name: memoria',
							'on:',
							'  push:',
							"    paths: ['.memoria/**']",
							'jobs:',
							'  sync:',
							'    if: github.ref_name == github.event.repository.default_branch',
							'    runs-on: ubuntu-latest',
							'    steps:',
							'      - uses: actions/checkout@v4',
							'      - env:',
							'          MEMORIA_SYNC_TOKEN: ${{ secrets.MEMORIA_SYNC_TOKEN }}',
							'        run: >',
							...send('${GITHUB_SHA::8}', '$GITHUB_SERVER_URL/$GITHUB_REPOSITORY').map(
								(l) => `          ${l}`
							)
						].join('\n')
					}
				]
			: []
	);
</script>

<svelte:head><title>Spaces · Admin · {data.instance.name}</title></svelte:head>

{#if form?.error}<p class="flash error" role="alert">{form.error}</p>{/if}
{#if form && 'done' in form && form.done}<p class="flash ok" role="status">{form.done}</p>{/if}

<Section id="spaces" title="Spaces">
	<p class="lead">
		A space groups the entries of one domain. Its owners approve its standards and skills; admins
		can too. Leave owners empty and only admins approve them.
	</p>
	<ol class="spaces">
		{#each data.spaces as s (s.id)}
			<li>
				<form
					method="POST"
					action="?/save"
					use:enhance={() =>
						async ({ update }) =>
							update({ reset: false })}
					class="space"
				>
					<input type="hidden" name="id" value={s.id} />
					<div class="field">
						<label for="name-{s.id}">Name</label>
						<input id="name-{s.id}" name="name" value={s.name} required />
					</div>
					<div class="field">
						<label for="slug-{s.id}">Slug</label>
						<input
							id="slug-{s.id}"
							name="slug"
							value={s.slug}
							required
							class="mono-input"
							readonly={s.slug === 'general'}
						/>
					</div>
					<div class="field wide">
						<label for="desc-{s.id}">Description</label>
						<input id="desc-{s.id}" name="description" value={s.description} />
					</div>
					<div class="field wide">
						<label for="owners-{s.id}">Owners</label>
						<input
							id="owners-{s.id}"
							name="owners"
							value={s.owners.join(', ')}
							placeholder="handles, separated by commas"
						/>
					</div>
					<div class="actions wide">
						<button class="button" type="submit">Save {s.name}</button>
						<a href="/s/{s.slug}">{s.entries} entries</a>
						{#if s.slug !== 'general' && !s.entries}
							<button class="linkish" type="submit" formaction="?/delete">Delete</button>
						{/if}
					</div>
				</form>
			</li>
		{/each}
	</ol>
</Section>

<Section id="sync" title="Sync from a repository">
	<p class="lead">
		A project can keep its entries as Markdown files in its repository’s <code>.memoria/</code>,
		reviewed in merge or pull requests, and have its CI send them here after each merge. A space’s
		sync token can only sync that space; what it sends is current and reviewed at once, since the
		review happened in git. Slugs get the space’s name in front: <code>authentication</code> becomes
		<code>&lt;space&gt;-authentication</code>.
	</p>
	<p class="lead">
		Without a CI job, anyone with the token syncs by hand with <code>memoria-sync</code>, run in the
		repository: it sends the folder as merged on the default branch, into the space named by
		<code>"space"</code> in <code>.memoria/memoria.json</code>. An admin’s own token syncs any
		space.
	</p>
	<div class="code by-hand" {@attach copyable}>
		<span class="code-lang">sh</span><button type="button" class="code-copy" data-copy hidden>
			Copy
		</button>
		<pre><code>{install}</code></pre>
	</div>
	{#if sync}
		<div class="created" {@attach copyable}>
			<p>
				<strong>Sync token for {sync.space} created.</strong> Store it in the repository’s CI as the
				masked variable or secret <code>MEMORIA_SYNC_TOKEN</code>; it is not shown again.
			</p>
			<div class="code">
				<span class="code-lang">token</span><button
					type="button"
					class="code-copy"
					data-copy
					hidden
				>
					Copy
				</button>
				<pre><code>{sync.token}</code></pre>
			</div>
			<p>
				Then add the job for the repository’s CI. Any CI that runs <code>tar</code> and
				<code>curl</code> works the same way.
			</p>
			{#each jobs as j (j.forge)}
				<p>{j.forge}, in <code>{j.file}</code>:</p>
				<div class="code">
					<span class="code-lang">yaml</span><button
						type="button"
						class="code-copy"
						data-copy
						hidden
					>
						Copy
					</button>
					<pre><code>{j.yaml}</code></pre>
				</div>
			{/each}
		</div>
	{/if}
	<table class="spec sync-table">
		<thead>
			<tr>
				<th scope="col">Space</th><th scope="col">Sync</th><th scope="col">
					<span class="visually-hidden">Actions</span>
				</th>
			</tr>
		</thead>
		<tbody>
			{#each data.spaces as s (s.id)}
				<tr>
					<td><strong>{s.name}</strong> <code class="muted">{s.slug}</code></td>
					<td>
						{#if s.sync?.tokens}
							As <a href="/u/{s.sync.handle}">@{s.sync.handle}</a>, {s.sync.lastUsed
								? `last on ${s.sync.lastUsed}`
								: 'not used yet'}
						{:else}
							<span class="muted">Off</span>
						{/if}
					</td>
					<td class="actions-cell">
						<div class="sync-actions">
							<form method="POST" action="?/syncToken" use:enhance>
								<input type="hidden" name="space" value={s.slug} />
								<button class="linkish" type="submit">
									{s.sync?.tokens ? 'New token' : 'Create a sync token'}
								</button>
							</form>
							{#if s.sync?.tokens}
								<form method="POST" action="?/revokeSync" use:enhance>
									<input type="hidden" name="space" value={s.slug} />
									<button class="linkish" type="submit">Revoke</button>
								</form>
							{/if}
						</div>
					</td>
				</tr>
			{/each}
		</tbody>
	</table>
</Section>

<Section id="new" title="New space">
	<form method="POST" action="?/save" use:enhance class="space">
		<div class="field">
			<label for="name-new">Name</label>
			<input id="name-new" name="name" required placeholder="Backend" />
		</div>
		<div class="field">
			<label for="slug-new">Slug</label>
			<input id="slug-new" name="slug" required placeholder="backend" class="mono-input" />
		</div>
		<div class="field wide">
			<label for="desc-new">Description</label>
			<input id="desc-new" name="description" placeholder="APIs, services and data stores." />
		</div>
		<div class="field wide">
			<label for="owners-new">Owners</label>
			<input id="owners-new" name="owners" placeholder="handles, separated by commas" />
		</div>
		<div class="actions wide">
			<button class="button primary" type="submit">Create the space</button>
		</div>
	</form>
</Section>

<style>
	.lead {
		max-width: var(--measure);
		color: var(--ink-2);
		margin-bottom: 1rem;
	}

	.spaces {
		list-style: none;
		padding: 0;
		border-top: 1px solid var(--ink);
	}

	.spaces li {
		padding-block: 1.25rem;
		border-bottom: 1px solid var(--rule);
	}

	.space {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 0.9rem 1.25rem;
		max-width: 46rem;
	}

	.space .field + .field {
		margin-top: 0;
	}

	.wide {
		grid-column: 1 / -1;
	}

	.mono-input {
		font-family: var(--mono);
		font-size: 0.875rem;
	}

	@media (max-width: 44rem) {
		.space {
			grid-template-columns: minmax(0, 1fr);
		}
	}

	.by-hand {
		margin-bottom: 1.5rem;
	}

	.created {
		display: grid;
		gap: 0.75rem;
		margin-bottom: 1.5rem;
		padding: 1rem 0;
		border-top: 2px solid var(--ink);
		border-bottom: 1px solid var(--rule);
		max-width: 52rem;
	}

	.created .code pre {
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}

	.sync-table {
		max-width: 52rem;
	}

	.sync-actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem 1.25rem;
		justify-content: flex-end;
	}
</style>
