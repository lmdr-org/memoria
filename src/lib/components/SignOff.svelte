<script lang="ts">
	import { shortHash } from '#lib/entry.ts';

	interface Props {
		slug: string;
		number: number;
		hash: string;
		author: string;
		reviewers: string[];
		/** The third signature: "Verified on" for procedures, "In force since" for standards. */
		third: { label: string; value: string | null };
		date: string;
		/** Local mode: the entry's file. Who wrote and reviewed it is then git's to tell. */
		file?: string | null;
		/** Synced from a repository by its space's sync account, after review in git. */
		merged?: boolean;
		/** When the sheet around it is in another language. */
		lang?: string;
	}

	let {
		slug,
		number,
		hash,
		author,
		reviewers,
		third,
		date,
		file = null,
		merged = false,
		lang
	}: Props = $props();
</script>

<footer class="signoff" aria-label="Sign-off" {lang}>
	{#if file}
		<div>
			<p class="value"><code>{file}</code></p>
			<p class="label">Kept in the repository</p>
		</div>
		<div>
			<p class="value">In git</p>
			<p class="label">Written and reviewed</p>
		</div>
	{:else if merged}
		<div>
			<p class="value"><a href="/u/{author}">@{author}</a></p>
			<p class="label">Synced from the repository by</p>
		</div>
		<div>
			<p class="value">Its repository</p>
			<p class="label">Reviewed in</p>
		</div>
	{:else}
		<div>
			<p class="value"><a href="/u/{author}">@{author}</a></p>
			<p class="label">Written by</p>
		</div>
		<div>
			<p class="value">
				{#if reviewers.length}
					{#each reviewers as h, i (h)}{i ? ', ' : ''}<a href="/u/{h}">
							@{h}
						</a>{#if h === author}<span class="blank own">(author)</span>{/if}{/each}
				{:else}
					<span class="blank">Awaiting review</span>
				{/if}
			</p>
			<p class="label">Reviewed by</p>
		</div>
	{/if}
	<div>
		<p class="value">
			{#if third.value}{third.value}{:else}<span class="blank">
					{third.label === 'Verified on' ? 'Not reported' : 'Not yet'}
				</span>{/if}
		</p>
		<p class="label">{third.label}</p>
	</div>
	<p class="id">
		{#if file}
			memoria:{slug} · sha256:<span title={hash}>{shortHash(hash)}</span>
		{:else}
			memoria:{slug} r{number} · {date} · sha256:<span title={hash}>{shortHash(hash)}</span>
		{/if}
	</p>
</footer>

<style>
	.signoff {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 2rem 2.5rem;
		margin-top: 4rem;
		padding-top: 1.5rem;
		border-top: 2px solid var(--ink);
	}

	.value {
		min-height: 1.75rem;
		padding-bottom: 0.35rem;
		border-bottom: 1px solid var(--ink);
		font-size: var(--t-body);
		font-weight: 600;
		overflow-wrap: anywhere;
	}

	.blank {
		font-weight: 400;
		color: var(--ink-3);
	}

	.own {
		margin-left: 0.3em;
	}

	.label {
		margin-top: 0.35rem;
		font-size: var(--t-xs);
		color: var(--ink-3);
	}

	.id {
		grid-column: 1 / -1;
		font-family: var(--mono);
		font-size: 0.75rem;
		color: var(--ink-3);
		overflow-wrap: anywhere;
	}

	@media (max-width: 44rem) {
		.signoff {
			grid-template-columns: minmax(0, 1fr);
			gap: 1.25rem;
		}
	}

	.value code {
		font-size: 0.8125rem;
		font-weight: 600;
		overflow-wrap: anywhere;
	}
</style>
