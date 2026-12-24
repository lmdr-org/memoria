<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import SheetHead from '#lib/components/SheetHead.svelte';
	import Section from '#lib/components/Section.svelte';
	import { copyable } from '#lib/copy.ts';
	import { counted } from '#lib/entry.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const origin = $derived(page.url.origin);
	const name = $derived(data.instance.name);
	const server = $derived(data.server);
	const local = $derived(data.local);
	const token = $derived(form && 'token' in form ? form.token : null);
	const tokenText = $derived(token ?? '<your token>');
	let stack = $state('');
	// svelte-ignore state_referenced_locally
	let project = $state(data.projects.length === 1 ? data.projects[0].slug : '');
	const tags = $derived(
		stack
			.split(/[,\s]+/)
			.map((t) => t.trim().toLowerCase())
			.filter(Boolean)
	);
	const tagList = $derived(tags.length ? tags : ['typescript', 'sveltekit']);
	// A local Memoria answers anyone on this machine; an instance may want a token.
	const auth = $derived(!local && (data.needsToken || token));
	const header = $derived(auth ? ` --header "Authorization: Bearer ${tokenText}"` : '');

	const mcpCommand = $derived(
		local
			? `claude mcp add --transport http --scope project ${server} ${origin}/mcp`
			: `claude mcp add --transport http ${server} ${origin}/mcp${header}`
	);
	const mcpJson = $derived(
		JSON.stringify(
			{
				mcpServers: {
					[server]: {
						type: 'http',
						url: `${origin}/mcp`,
						...(auth ? { headers: { Authorization: `Bearer ${tokenText}` } } : {})
					}
				}
			},
			null,
			2
		)
	);
	// Codex reads the token from the environment, VS Code asks for it once.
	const codexToml = $derived(
		[
			`[mcp_servers.${server}]`,
			`url = "${origin}/mcp"`,
			...(auth ? ['bearer_token_env_var = "MEMORIA_TOKEN"'] : [])
		].join('\n')
	);
	const vscodeJson = $derived(
		JSON.stringify(
			{
				...(auth
					? {
							inputs: [
								{
									type: 'promptString',
									id: 'memoria-token',
									description: `API token for ${name}`,
									password: true
								}
							]
						}
					: {}),
				servers: {
					[server]: {
						type: 'http',
						url: `${origin}/mcp`,
						...(auth ? { headers: { Authorization: 'Bearer ${input:memoria-token}' } } : {})
					}
				}
			},
			null,
			2
		)
	);
	const question = $derived(
		`Which ${name} standards apply to a ${tagList.join(' and ')} project? Give each one's slug.`
	);
	const checkCommand = $derived(
		`curl -fsS${header.replace(' --header', ' -H')} "${origin}/standards.md?tags=${tagList.join(',')}"`
	);
	// Several Memoria side by side: the organisation's for its standards, the project's own.
	const bothJson = $derived(
		JSON.stringify(
			{
				mcpServers: local
					? {
							'memoria-acme': {
								type: 'http',
								url: 'https://memoria.example.com/mcp',
								headers: { Authorization: 'Bearer ${MEMORIA_TOKEN}' }
							},
							[server]: { type: 'http', url: `${origin}/mcp` }
						}
					: {
							[server]: {
								type: 'http',
								url: `${origin}/mcp`,
								...(data.needsToken
									? { headers: { Authorization: 'Bearer ${MEMORIA_TOKEN}' } }
									: {})
							},
							'memoria-my-project': { type: 'http', url: 'http://localhost:4000/mcp' }
						}
			},
			null,
			2
		)
	);
	const compose = $derived(
		[
			'# .memoria/compose.yml: docker compose -f .memoria/compose.yml up -d',
			'services:',
			'  memoria:',
			`    image: ${data.image}`,
			'    ports:',
			'      - "127.0.0.1:4000:3000"',
			'    environment:',
			'      MEMORIA_DIR: /knowledge',
			'    volumes:',
			'      - .:/knowledge',
			'    # Files are written as uid 1000; set user: "UID:GID" if yours differs.',
			'    restart: unless-stopped'
		].join('\n')
	);
	const projectJson = `{
  "name": "My project",
  "description": "What this project knows, for its developers and their agents."
}`;
	const snippet = $derived(
		[
			`## ${name}`,
			'',
			`${local ? "This project's" : "This organisation's"} standards, recipes and skills live in ${name}, available as the MCP server \`${server}\`.`,
			'',
			...(project
				? [
						`- At the start of a task, call \`context\` with project "${project}"${tags.length ? ` and tags ${JSON.stringify(tagList)}` : ''}: its datasheet, features and standards in one call. Read datasheet sections only when the task needs them.`,
						`- Follow every MUST rule of the standards it returns. SHOULD rules need a stated reason to skip.`
					]
				: [
						`- Before writing or reviewing code, call \`standards\` with tags ${JSON.stringify(tagList)} and follow every MUST rule. SHOULD rules need a stated reason to skip.`
					]),
			`- Before building something, check \`map\` for a project that already has it.`,
			`- Before searching the web for a technical problem, call \`search\` there.`,
			`- When a skill's description matches the task, load it with \`skill\` and follow it.`,
			...(data.demo
				? []
				: [
						`- Keep the project's plans current: tick a task with \`task\` when you finish it; add what you leave undone, and what only a person may do (a secret, a deploy, a merge), as tasks with the exact commands.`
					]),
			`- Cite what you used as memoria:<slug>${local ? '' : ' r<n>'}.`,
			`- If other Memoria servers are connected, query them too. A project's rules add to the organisation's; where they conflict, the project's rule wins in this project.`,
			'',
			`Without MCP: \`curl -s${auth ? ' -H "Authorization: Bearer $MEMORIA_TOKEN"' : ''} "${project ? `${origin}/context.md?project=${project}` : `${origin}/standards.md?tags=${tagList.join(',')}`}"\``
		].join('\n')
	);
	const skillsCommand = $derived(
		`curl -fsSL${header.replace(' --header', ' -H')} ${origin}/skills.zip -o /tmp/memoria-skills.zip\nunzip -o /tmp/memoria-skills.zip -d .claude/skills`
	);
	const filingCommand = $derived(
		local
			? `mkdir -p .claude/skills/${server}\ncurl -fsSL ${origin}/connect/SKILL.md -o .claude/skills/${server}/SKILL.md`
			: [
					`mkdir -p ~/.claude/skills/${server} ~/.config/memoria`,
					`curl -fsSL${header.replace(' --header', ' -H')} ${origin}/connect/SKILL.md -o ~/.claude/skills/${server}/SKILL.md`,
					// Only with a fresh token: a placeholder would overwrite a saved one.
					...(token ? [`(umask 077; printf '%s' '${token}' > ~/.config/memoria/token)`] : [])
				].join('\n')
	);
</script>

{#snippet code(lang: string, text: string)}
	<div class="code">
		<span class="code-lang">{lang}</span><button type="button" class="code-copy" data-copy hidden>
			Copy
		</button>
		<pre><code>{text}</code></pre>
	</div>
{/snippet}

<svelte:head><title>Connect an agent · {name}</title></svelte:head>

<SheetHead
	title="Connect an agent"
	summary={local
		? `Make ${name} the first place agents look in this project: its standards before they write code, its recipes before they search the web, its skills when a task matches.`
		: `Make ${name} the first place your agents look: the standards before they write code, the recipes before they search the web, the skills when a task matches.`}
>
	{#snippet side()}
		<dl class="served">
			<dt>Served to agents</dt>
			<dd>{counted(data.counts.standards, 'standard')}</dd>
			<dd>{counted(data.counts.recipes, 'recipe')}</dd>
			<dd>{counted(data.counts.skills, 'skill')}</dd>
		</dl>
	{/snippet}
</SheetHead>

{#if form && 'error' in form && form.error}<p class="flash error" role="alert">{form.error}</p>{/if}

<div class="sheet wide">
	<div class="body" {@attach copyable}>
		{#if local}
			<Section id="run" num="1" title="Run it beside the code">
				<p class="lead">
					{name} reads the entries from <code>{local.dir}/</code> in the repository. Each developer runs
					it on their machine; the files travel with git, and are reviewed with the code.
				</p>
				{@render code('yaml', compose)}
				<p class="lead">
					Optional: <code>{local.dir}/memoria.json</code> names the project for people and agents.
				</p>
				{@render code('json', projectJson)}
				<p class="muted small">
					Commit both files. A teammate who pulls the branch runs the same command and gets the same
					knowledge.
				</p>
			</Section>
		{:else}
			<Section id="token" num="1" title="A token for this machine">
				{#if data.demo}
					<p class="lead">
						This demonstration needs none: anyone reads it, nobody has an account. On an instance of
						your own, a token lets agents propose entries under your name.
					</p>
				{:else if token}
					<p class="lead">
						<strong>Token “{form && 'name' in form ? form.name : ''}” created.</strong> It is already
						in the commands below. It is not shown again.
					</p>
					{@render code('text', token)}
				{:else if data.signedIn}
					<p class="lead">
						{#if data.needsToken}{name} is members-only: agents authenticate with a token tied to your
							account.{:else}Reading needs no token. One lets your agents propose entries under your
							name; they go through review like anything else.{/if}
					</p>
					<form method="POST" action="?/token" use:enhance class="token">
						<label for="tname" class="visually-hidden">Token name</label>
						<input id="tname" name="name" placeholder="laptop, Claude Code" />
						<button class="button primary" type="submit">Create a token</button>
					</form>
					<p class="muted small">
						Tokens are listed and revoked under <a href="/settings">Settings</a>.
					</p>
				{:else}
					<p class="lead">
						{#if data.needsToken}{name} is members-only. <a href="/login?next=/connect">Sign in</a> to
							create a token.{:else}Reading needs no token. <a href="/login?next=/connect">
								Sign in
							</a> to let agents propose entries.{/if}
					</p>
				{/if}
			</Section>
		{/if}

		<Section id="mcp" num="2" title="Add the MCP server">
			<p class="lead">
				Claude Code{#if local}, for everyone working on this project: the command writes
					<code>.mcp.json</code>; commit it{/if}:
			</p>
			{@render code('sh', mcpCommand)}
			<details class="client">
				<summary>Codex</summary>
				<p class="lead">
					In <code>~/.codex/config.toml</code>{#if auth}, with the token in the environment variable
						<code>MEMORIA_TOKEN</code>{/if}:
				</p>
				{@render code('toml', codexToml)}
			</details>
			<details class="client">
				<summary>VS Code</summary>
				<p class="lead">
					In the repository’s <code>.vscode/mcp.json</code>{#if auth}. VS Code asks for the token
						once and keeps it out of the file{/if}:
				</p>
				{@render code('json', vscodeJson)}
			</details>
			<details class="client">
				<summary>Cursor, Claude Desktop and others</summary>
				<p class="lead">
					Any client that reads an <code>mcpServers</code> file, such as
					<code>~/.cursor/mcp.json</code>:
				</p>
				{@render code('json', mcpJson)}
			</details>
			<p class="muted small">
				Tools: <code>context</code>, <code>map</code>, <code>todo</code>, <code>standards</code>,
				<code>search</code>, <code>get</code>, <code>skill</code>,
				<code>source</code>{#if !data.demo}, <code>propose</code>, <code>task</code>{/if}. The
				server tells agents, as it connects, to start from a project’s <code>context</code> and to read
				datasheets by section.
			</p>
			<h3 class="sub">Several Memoria at once</h3>
			<p class="lead">
				Each Memoria has its own server name, here <code>{server}</code>, so an agent can use
				several:
				{local
					? "the organisation's for its house standards, this one for the project."
					: "this one for the organisation's standards, a local one for a project's own knowledge."}
				Agents query each, and where rules conflict, the project's win within the project. In a project’s
				<code>.mcp.json</code>, a token comes from the environment, never from git:
			</p>
			{@render code('json', bothJson)}
		</Section>

		<Section id="check" num="3" title="Check that it works">
			{#if !data.counts.standards}
				<p class="lead">
					No standard is served yet, so agents will answer that none applies.
					{#if local}<a href="/propose?kind=standard">Write one</a> first.{:else}<a href="/review">
							Approve one
						</a>
						or <a href="/propose?kind=standard">write one</a> first.{/if}
				</p>
			{/if}
			<p class="lead">
				Start a new session of your agent and ask it. It should call <code>standards</code> and name what
				this instance holds:
			</p>
			{@render code('text', question)}
			<p class="lead">
				The same answer without an agent, to tell a wrong address from a wrong setup:
			</p>
			{@render code('sh', checkCommand)}
		</Section>

		<Section id="first" num="4" title="Make it the first place they look">
			<p class="lead">
				Put this in {local ? 'the' : 'each'} repository’s <code>CLAUDE.md</code> or
				<code>AGENTS.md</code>. Name the project’s stack: agents then get exactly the standards
				tagged with it, plus those tagged <code>all</code>.
			</p>
			{#if data.projects.length}
				<div class="field stack">
					<label for="project">This repository’s project</label>
					<select id="project" bind:value={project}>
						<option value="">None: standards by stack only</option>
						{#each data.projects as p (p.slug)}<option value={p.slug}>{p.title}</option>{/each}
					</select>
				</div>
			{/if}
			<div class="field stack">
				<label for="stack">This project’s stack</label>
				<input
					id="stack"
					bind:value={stack}
					placeholder="typescript, sveltekit, docker"
					list="known-tags"
				/>
				<datalist id="known-tags">
					{#each data.tags as t (t)}<option value={t}></option>{/each}
				</datalist>
			</div>
			{@render code('markdown', snippet)}
		</Section>

		<Section id="skills" num="5" title="Install the skills">
			<p class="lead">
				Agents can load skills through MCP. To have Claude Code trigger them natively, unpack them
				into {local ? 'the' : 'a'} project’s <code>.claude/skills</code>{#if !local}, or into
					<code>~/.claude/skills</code> for every project{/if}:
			</p>
			{@render code('sh', skillsCommand)}
			<p class="muted small">
				{local
					? 'Every skill that loads is in the archive.'
					: 'Only reviewed skills are in the archive.'} Run it again to update them.
			</p>
		</Section>

		{#if !data.demo}
			<Section
				id="filing"
				num="6"
				title={local ? 'Let Claude Code record knowledge' : 'Let Claude Code file entries'}
			>
				<p class="lead">
					{#if local}A skill, <code>{server}</code>, that turns notes, a guide or a problem just
						solved into files in <code>{local.dir}/</code>, checks that they load, and leaves them
						for you to commit. Commit it too, so the whole team has it:{:else}A skill, <code>
							{server}
						</code>, that turns notes, a guide or a problem just solved into {name} entries, and proposes
						them for review with your token:{/if}
				</p>
				{@render code('sh', filingCommand)}
				<p class="muted small">
					Then ask Claude Code to “add this to {name}”.
					{#if local}It looks in {local.dir}/ first, writes the entry in
						<a href="/about#markdown">Memoria Markdown</a>, and names the file to commit.{:else}It
						searches first, writes the entry in <a href="/about#markdown">Memoria Markdown</a>, and
						gives you the review link. {#if !token}Create a token above first: the command then also
							saves it in <code>~/.config/memoria/token</code>.{/if}{/if}
				</p>
			</Section>
		{/if}

		<Section id="http" num={data.demo ? 6 : 7} title="Without MCP">
			<div class="table-scroll">
				<table class="spec">
					<thead><tr><th scope="col">Endpoint</th><th scope="col">Returns</th></tr></thead>
					<tbody>
						<tr>
							<td><code>GET /standards.md?tags=</code></td><td>
								Every standard for a stack, rules only, in one fetch.
							</td>
						</tr>
						<tr>
							<td><code>GET /llms.txt</code></td><td>
								The index of {local ? '' : 'reviewed '}entries, by type, with sizes in tokens.
							</td>
						</tr>
						<tr>
							<td><code>GET /e/&lbrace;slug&rbrace;.md</code></td><td>
								One entry as compact Markdown; <code>?full=1</code> adds the notes.
							</td>
						</tr>
						<tr>
							<td><code>GET /e/&lbrace;slug&rbrace;/SKILL.md</code></td><td>
								A skill, ready for an agent.
							</td>
						</tr>
						<tr>
							<td><code>GET /api/search?q=&amp;kind=</code></td><td>
								Matches as JSON, without bodies.
							</td>
						</tr>
						<tr>
							<td><code>GET /e/&lbrace;slug&rbrace;/source.md</code></td><td>
								An entry as Memoria Markdown, to edit{local ? '' : '; it may be unreviewed'}.
							</td>
						</tr>
						<tr>
							<td><code>GET /okf.zip</code></td><td>
								Every {local ? '' : 'reviewed '}entry as files other tools read, in the
								<a
									href="https://github.com/open-knowledge-format/open-knowledge-format"
									rel="noopener noreferrer"
								>
									Open Knowledge Format
								</a>.
							</td>
						</tr>
						{#if !data.demo}
							<tr>
								<td><code>POST /api/entries</code></td><td>
									{local
										? 'Writes one entry sent as Memoria Markdown to its file.'
										: 'Files one entry sent as Memoria Markdown, as the token’s owner.'}
								</td>
							</tr>
						{/if}
					</tbody>
				</table>
			</div>
			{#if auth}<p class="muted small">
					Send <code>Authorization: Bearer &lt;token&gt;</code> with each request.
				</p>{/if}
		</Section>

		{#if !local}
			<Section id="local" num={data.demo ? 7 : 8} title="A Memoria for one project">
				<p class="lead">
					The same image runs beside a project, with no accounts: its entries are Markdown files in
					the repository’s <code>.memoria/</code>, versioned and reviewed with the code. Each
					developer runs it on their machine:
				</p>
				{@render code('yaml', compose)}
				<p class="muted small">
					Then open <code>http://localhost:4000/connect</code> to connect agents to it, next to
					{name}. To have its datasheets here too, its CI can send <code>.memoria/</code> after each merge:
					an admin gets the token and the job under Admin, Spaces.
				</p>
			</Section>
		{/if}
	</div>
</div>

<style>
	.served {
		display: grid;
		justify-items: end;
		gap: 0.2rem;
		font-size: var(--t-sm);
		font-variant-numeric: tabular-nums;
	}

	.served dt {
		color: var(--ink-3);
		margin-bottom: 0.2rem;
	}

	.lead {
		max-width: var(--measure);
		margin-bottom: 0.25rem;
	}

	.lead + .code,
	.field + .code {
		margin-top: 0.5rem;
	}

	.code + .lead {
		margin-top: 1.5rem;
	}

	.code pre {
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}

	.sub {
		margin-top: 2rem;
		font-size: var(--t-base);
	}

	.client {
		padding-block: 0.6rem;
		border-bottom: 1px solid var(--rule-faint);
	}

	.code + .client {
		margin-top: 1rem;
		border-top: 1px solid var(--rule-faint);
	}

	.client summary {
		width: fit-content;
		cursor: pointer;
		font-weight: 600;
		font-size: var(--t-sm);
	}

	.client .lead {
		margin-top: 0.6rem;
	}

	.small {
		margin-top: 0.75rem;
		font-size: var(--t-sm);
	}

	.token {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		gap: 0.5rem;
		max-width: 32rem;
		margin-top: 0.75rem;
	}

	.stack {
		max-width: 32rem;
		margin-top: 1rem;
	}

	@media (max-width: 44rem) {
		.served {
			justify-items: start;
		}
	}
</style>
