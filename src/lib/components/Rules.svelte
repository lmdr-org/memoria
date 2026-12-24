<script lang="ts">
	interface RenderedRule {
		level: 'must' | 'should' | 'may';
		html: string;
	}

	let { rules }: { rules: RenderedRule[] } = $props();
</script>

<ol class="rules">
	{#each rules as r, i (i)}
		<li id="rule-r{i + 1}">
			<span class="n">R{i + 1}</span>
			<span class="level {r.level}">{r.level}</span>
			<div class="text prose">{@html r.html}</div>
		</li>
	{/each}
</ol>

<style>
	.rules {
		grid-column: 1 / -1;
		list-style: none;
		padding: 0;
		border-top: 1px solid var(--ink);
	}

	li {
		display: grid;
		grid-template-columns: var(--gutter) 5rem minmax(0, 1fr);
		column-gap: 0;
		align-items: baseline;
		padding-block: 0.8rem;
		border-bottom: 1px solid var(--rule);
		scroll-margin-top: 1.5rem;
	}

	li > :first-child {
		padding-right: var(--gap);
	}

	.n {
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}

	/* Requirement levels read like the MIN / MAX columns of a spec table. */
	.level {
		font-weight: 700;
		font-stretch: 88%;
		font-size: 0.8125rem;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}

	.level.should,
	.level.may {
		color: var(--ink-2);
	}

	.level.may {
		font-weight: 600;
	}

	.text {
		font-size: var(--t-body);
	}

	.text :global(> :first-child) {
		margin-top: 0;
	}

	@media (max-width: 44rem) {
		li {
			grid-template-columns: 2.25rem 4.5rem minmax(0, 1fr);
		}

		li > :first-child {
			padding-right: 0.5rem;
		}
	}
</style>
