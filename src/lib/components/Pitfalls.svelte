<script lang="ts">
	interface RenderedPitfall {
		symptom: string;
		cause: string;
		fix: string;
	}

	let { section, items }: { section: string; items: RenderedPitfall[] } = $props();
</script>

<ol class="pitfalls">
	{#each items as p, i (i)}
		<li id="pitfall-{section}.{i + 1}">
			<span class="n">{section}.{i + 1}</span>
			<div>
				<p class="symptom">{@html p.symptom}</p>
				<dl>
					<dt>Cause</dt>
					<dd>{@html p.cause}</dd>
					<dt>Fix</dt>
					<dd class="prose">{@html p.fix}</dd>
				</dl>
			</div>
		</li>
	{/each}
</ol>

<style>
	.pitfalls {
		grid-column: 1 / -1;
		list-style: none;
		padding: 0;
	}

	li {
		display: grid;
		grid-template-columns: var(--gutter) minmax(0, 1fr);
		column-gap: var(--gap);
		padding-block: 1rem;
		border-top: 1px solid var(--rule-faint);
		scroll-margin-top: 1.5rem;
	}

	li:first-child {
		border-top: 0;
		padding-top: 0.25rem;
	}

	.n {
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		font-size: var(--t-body);
		line-height: 1.5;
	}

	.symptom {
		font-weight: 650;
		font-size: var(--t-body);
		line-height: 1.5;
		max-width: var(--measure);
	}

	dl {
		display: grid;
		grid-template-columns: 3.25rem minmax(0, 1fr);
		gap: 0.3rem 0.75rem;
		margin-top: 0.4rem;
		max-width: calc(var(--measure) + 4rem);
	}

	dt {
		font-size: 0.6875rem;
		font-weight: 700;
		font-stretch: 88%;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--ink-3);
		line-height: 1.6rem;
	}

	dd {
		font-size: var(--t-base);
		line-height: 1.6;
		color: var(--ink-2);
	}

	dd.prose {
		color: var(--ink);
		font-size: var(--t-base);
	}

	@media (max-width: 44rem) {
		li {
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
