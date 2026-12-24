<script lang="ts">
	import { enhance } from '$app/forms';
	import SheetHead from '#lib/components/SheetHead.svelte';
	import Section from '#lib/components/Section.svelte';
	import State from '#lib/components/State.svelte';
	import Findings from '#lib/components/Findings.svelte';
	import { RULE_LABELS } from '#lib/rules.ts';
	import { KIND_LABELS, cap, counted, shortHash } from '#lib/entry.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const r = $derived(data.revision);
	const changedFields = $derived(data.diff.filter((d) => d.changed));
	const unchanged = $derived(data.diff.filter((d) => !d.changed));
	let showAll = $state(false);
	// svelte-ignore state_referenced_locally
	let comment = $state(data.mine?.comment ?? '');
	let missing = $state(false);
	let busy = $state<'approve' | 'object' | null>(null);
	// Each button sends its own verdict. An objection needs a comment, so it
	// is caught here before the round-trip; the server checks it again.
	const decide = ({ submitter, cancel }: { submitter: HTMLElement | null; cancel: () => void }) => {
		const verdict = submitter?.getAttribute('value') === 'object' ? 'object' : 'approve';
		if (verdict === 'object' && comment.trim().length < 3) {
			missing = true;
			cancel();
			document.getElementById('comment')?.focus();
			return;
		}
		missing = false;
		busy = verdict;
		return async ({ update }: { update: (o?: { reset?: boolean }) => Promise<void> }) => {
			await update({ reset: false });
			busy = null;
		};
	};
	const providerName: Record<string, string> = {
		local: 'Email account',
		oidc: 'Single sign-on',
		github: 'GitHub',
		gitlab: 'GitLab',
		dev: 'Dev account'
	};
</script>

<svelte:head>
	<title>r{r.number} of {data.slug} · {data.instance.name}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<SheetHead title={r.title} small partno={data.slug}>
	{#snippet docline()}
		<span class="kind">{KIND_LABELS[data.kind].one}</span> · {data.space.name} · r{r.number} · {r.date}
		by
		<a href="/u/{data.author.handle}">@{data.author.handle}</a>
		<span class="nowrap">· <State state={data.state} /></span>
	{/snippet}
	<p class="summary">
		{#if data.isNewEntry}A new {KIND_LABELS[data.kind].one.toLowerCase()}.{:else if data.base}An
			edit of r{data.base.number}.{/if}
		<a href="/e/{data.slug}?rev={r.number}">Read it as a sheet</a>
	</p>
</SheetHead>

{#if data.filed === 'live'}
	<p class="flash ok" role="status">
		Saved and live for people. Agents get it when {data.approval}.
	</p>
{:else if data.filed && data.ownWork === 'alone' && data.canReview}
	<p class="flash ok" role="status">
		Filed. Nobody else can approve it yet, so <a href="#decision">you can</a>: agents get it then.
	</p>
{:else if data.filed}
	<p class="flash ok" role="status">Filed. It goes live when {data.approval}.</p>
{/if}
{#if form?.error}<p class="flash error" role="alert">{form.error}</p>{/if}
{#if form && 'done' in form && form.done}<p class="flash ok" role="status">{form.done}</p>{/if}
{#if data.stale}
	<div class="notice spot">
		<State state="superseded" />
		<p>
			Another revision became current after this one was proposed. The author needs to apply this
			change again on top of it.
		</p>
	</div>
{:else if data.live}
	<div class="notice spot">
		<State state="unreviewed" />
		<p>
			This revision is already live for people. Review it now: approve it so agents get it, or
			revert it.
		</p>
	</div>
{/if}

<div class="sheet">
	<div class="body">
		<Section id="change" title="Change">
			<p class="prose">{r.message}</p>
		</Section>

		<Section
			id="checks"
			title="Automated checks"
			aux={r.lint.length ? cap(counted(r.lint.length, 'finding')) : undefined}
		>
			<div class="checks">
				<Findings
					findings={r.lint}
					labels={RULE_LABELS}
					empty="Nothing flagged. The checks look for invisible characters, instructions aimed at a model, remote scripts piped to a shell, secrets and encoded blobs. Read the change anyway."
				/>
			</div>
		</Section>

		<Section
			id="diff"
			title={data.isNewEntry ? 'Content' : 'Changes'}
			aux={data.isNewEntry
				? 'as source, invisible characters made visible'
				: `from r${data.base?.number}`}
		>
			{#each showAll || data.isNewEntry ? data.diff : changedFields as d (d.key)}
				<div class="field-diff" class:changed={d.changed && !data.isNewEntry}>
					<h3>
						{d.label}{#if !d.changed && !data.isNewEntry}<span class="muted"> unchanged</span>{/if}
					</h3>
					<pre class="src">{#each d.parts as p, i (i)}{#if p.added}<ins>{p.value}</ins
								>{:else if p.removed}<del>{p.value}</del>{:else}{p.value}{/if}{/each}</pre>
				</div>
			{/each}
			{#if unchanged.length && !data.isNewEntry}
				<p class="unchanged">
					Unchanged: {unchanged.map((d) => d.label).join(', ')}.
					<button type="button" class="linkish" onclick={() => (showAll = !showAll)}>
						{showAll ? 'Hide them' : 'Show them'}
					</button>
				</p>
			{/if}
		</Section>

		<Section id="reviews" title="Reviews" aux="{data.approvals} of {data.quorum} approvals">
			{#if data.reviews.length}
				<ol class="reviews">
					{#each data.reviews as v (v.id)}
						<li>
							<p class="who">
								<span class="state" class:objected={v.verdict === 'object'}>
									{v.verdict === 'approve' ? 'Approved' : 'Objected'}
								</span>
								<a href="/u/{v.reviewer}">@{v.reviewer}</a>
								<span class="muted">{v.date}</span>
							</p>
							{#if v.comment}<p class="comment">{v.comment}</p>{/if}
						</li>
					{/each}
				</ol>
			{:else}
				<p class="muted">No review yet. Decided by {data.approversLabel}.</p>
			{/if}
		</Section>
	</div>

	<aside aria-label="Decision">
		<section class="info">
			<h2>Status</h2>
			<dl>
				<dt>State</dt>
				<dd><State state={data.state} /></dd>
				<dt>Approvals</dt>
				<dd>{data.approvals} of {data.quorum}</dd>
				<dt>Decided by</dt>
				<dd>{data.approversLabel}</dd>
				<dt>Size</dt>
				<dd>{r.tokens.toLocaleString('en')} tokens</dd>
				<dt>SHA-256</dt>
				<dd><code class="bare" title={r.hash}>{shortHash(r.hash)}</code></dd>
			</dl>
		</section>

		<section class="info">
			<h2>Author</h2>
			<dl>
				<dt>Handle</dt>
				<dd><a href="/u/{data.author.handle}">@{data.author.handle}</a></dd>
				<dt>Account</dt>
				<dd>
					{#if data.author.provider === 'system'}A starter entry, not a person
					{:else}{providerName[data.author.provider] ??
							data.author.provider}{#if data.author.since}, since {data.author.since}{/if}{/if}
				</dd>
				<dt>Reviewed work</dt>
				<dd>{counted(data.author.accepted, 'revision')}</dd>
			</dl>
		</section>

		<section class="info" id="decision">
			<h2>Your decision</h2>
			{#if data.canReview}
				{#if data.ownWork}
					<p class="mine">
						You wrote this revision{#if data.ownWork === 'alone'}, and nobody else can approve it
							yet{/if}. Its sign-off will name you as author and approver.
					</p>
				{/if}
				{#if data.mine}
					<p class="mine">
						You {data.mine.verdict === 'approve' ? 'approved' : 'objected to'} this revision. Deciding
						again replaces it.
					</p>
				{/if}
				<form method="POST" action="?/review" use:enhance={decide}>
					<label for="comment" class="label">Comment</label>
					<textarea
						id="comment"
						name="comment"
						rows="4"
						placeholder="What you checked, or what is wrong"
						aria-describedby="decide-hint{missing ? ' comment-error' : ''}"
						aria-invalid={missing ? 'true' : undefined}
						bind:value={comment}
						oninput={() => (missing = false)}></textarea>
					{#if missing}<p class="error" id="comment-error">
							Say what is wrong, so the author can fix it.
						</p>{/if}
					<p class="hint" id="decide-hint">
						Approve if you read it and it is correct and safe to follow. Object if it must not reach
						agents as is; the comment then says why.
					</p>
					<div class="decide">
						<button
							class="button primary"
							type="submit"
							name="verdict"
							value="approve"
							disabled={busy !== null}
							aria-busy={busy === 'approve' ? 'true' : undefined}
						>
							Approve
						</button>
						<button
							class="button danger"
							type="submit"
							name="verdict"
							value="object"
							disabled={busy !== null}
							aria-busy={busy === 'object' ? 'true' : undefined}
						>
							Object
						</button>
					</div>
				</form>
			{:else}
				<p>
					{data.demo ? 'An owner of the space decides here, once signed in.' : data.whyNot}
				</p>
				{#if !data.demo && data.whyNot?.startsWith('Sign in')}<p>
						<a class="button" href="/login?next=/r/{r.id}">Sign in</a>
					</p>{/if}
			{/if}
		</section>

		{#if data.canRevert}
			<section class="info">
				<h2>Revert</h2>
				<details>
					<summary>Put the previous revision back</summary>
					<form method="POST" action="?/revert" use:enhance class="stack">
						<label for="revert-reason" class="label">Why, for the author</label>
						<textarea id="revert-reason" name="reason" rows="3" required minlength="3"></textarea>
						<button class="button danger" type="submit">Revert r{r.number}</button>
					</form>
				</details>
			</section>
		{/if}

		{#if data.isAuthor}
			<section class="info">
				<h2>Your revision</h2>
				<p>
					Withdraw it if you no longer want it published, or edit the entry again to replace it.
				</p>
				<form method="POST" action="?/withdraw" use:enhance class="actions">
					<button class="button" type="submit">Withdraw r{r.number}</button>
					<a href="/e/{data.slug}/edit">Revise it</a>
				</form>
			</section>
		{/if}

		{#if data.canReject}
			<section class="info">
				<h2>Reject</h2>
				<details>
					<summary>Close it without publishing</summary>
					<form method="POST" action="?/reject" use:enhance class="stack">
						<label for="reason" class="label">Reason, shown to the author</label>
						<textarea id="reason" name="reason" rows="3" required minlength="3"></textarea>
						<button class="button danger" type="submit">Reject r{r.number}</button>
					</form>
				</details>
			</section>
		{/if}
	</aside>
</div>

<style>
	.bare {
		background: none;
		padding: 0;
		font-size: 0.8125rem;
	}

	.checks {
		border-top: 1px solid var(--ink);
	}

	.field-diff {
		position: relative;
		padding-block: 0.75rem 1rem;
		border-top: 1px solid var(--rule);
	}

	.field-diff:first-of-type {
		border-top-color: var(--ink);
	}

	.field-diff.changed::before {
		content: '';
		position: absolute;
		left: calc(-1 * var(--gap) / 2 - 1.5px);
		top: 0.85rem;
		bottom: 1rem;
		width: 3px;
		background: var(--ink);
	}

	@media (max-width: 44rem) {
		/* No gutter on phones: the bar sits in the page margin, clear of the text. */
		.field-diff.changed::before {
			left: -0.6rem;
		}
	}

	.field-diff h3 {
		font-size: var(--t-sm);
		font-weight: 700;
		margin-bottom: 0.5rem;
	}

	.field-diff h3 .muted {
		font-weight: 400;
	}

	.src {
		font-family: var(--mono);
		font-size: 0.8125rem;
		line-height: 1.6;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
		max-height: 40rem;
		overflow-y: auto;
		scrollbar-width: thin;
	}

	ins {
		background: var(--ins);
		color: var(--ins-ink);
		text-decoration: none;
	}

	del {
		background: var(--del);
		color: var(--del-ink);
		text-decoration: line-through;
		text-decoration-thickness: 1px;
	}

	.unchanged {
		padding-top: 0.75rem;
		border-top: 1px solid var(--rule);
		font-size: var(--t-sm);
		color: var(--ink-3);
	}

	.reviews {
		list-style: none;
		padding: 0;
		border-top: 1px solid var(--ink);
		max-width: var(--measure);
	}

	.reviews li {
		padding-block: 0.75rem;
		border-bottom: 1px solid var(--rule-faint);
	}

	.who {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 0.75rem;
		align-items: baseline;
		font-size: var(--t-sm);
	}

	.who .state.objected {
		color: var(--spot-text);
	}

	.comment {
		margin-top: 0.35rem;
		color: var(--ink-2);
	}

	aside form {
		display: grid;
		gap: 0.75rem;
		padding-top: 0.75rem;
	}

	aside .mine {
		padding-top: 0.75rem;
		font-size: var(--t-sm);
		color: var(--ink-2);
	}

	aside .hint {
		font-size: var(--t-sm);
		color: var(--ink-3);
	}

	aside .error {
		font-size: var(--t-sm);
		font-weight: 600;
		color: var(--spot-text);
	}

	.decide {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}

	aside .label {
		font-size: var(--t-sm);
		font-weight: 650;
	}

	aside textarea {
		font-family: var(--sans);
		font-size: var(--t-sm);
		min-height: 5rem;
	}

	aside .button {
		justify-self: start;
	}

	aside details summary {
		padding-block: 0.5rem;
		font-size: var(--t-sm);
		cursor: pointer;
		list-style: none;
		text-decoration: underline;
		text-decoration-color: var(--rule);
		text-underline-offset: 0.2em;
	}

	aside details summary::-webkit-details-marker {
		display: none;
	}
</style>
