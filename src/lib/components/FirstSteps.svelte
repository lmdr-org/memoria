<script lang="ts">
	/**
	 * What stands between a new instance and its first agent, told from its real
	 * state. Admins see it until agents read a standard; then it is gone.
	 */
	interface Props {
		steps: { standards: number; waiting: number; connected: boolean; company: boolean };
	}

	let { steps }: Props = $props();
	const review = $derived(steps.waiting === 1 ? 'the entry' : `the ${steps.waiting} entries`);
</script>

<section class="first" aria-labelledby="first-h">
	<h2 id="first-h">
		{steps.standards ? 'No agent has connected yet' : 'Agents get no standard yet'}
	</h2>
	<ol>
		<li class:done={steps.standards > 0}>
			<span class="n">1</span>
			<p>
				{#if steps.standards}A standard is approved.{:else if steps.waiting}<a href="/review">
						Decide on {review}
					</a>
					waiting for you, or <a href="/propose?kind=standard">write a standard</a> of your own. Agents
					get what you approve.{:else}<a href="/propose?kind=standard">
						Write your first standard
					</a>: one rule every project here should follow. Then approve it.{/if}
			</p>
			{#if steps.standards}<span class="state">Done</span>{/if}
		</li>
		<li class:done={steps.connected}>
			<span class="n">2</span>
			<p>
				{#if steps.connected}An agent has read this instance.{:else}<a href="/connect">
						Connect an agent
					</a>, then ask it which standards apply to its project.{/if}
			</p>
			{#if steps.connected}<span class="state">Done</span>{/if}
		</li>
		<li class:done={steps.company}>
			<span class="n">3</span>
			<p>
				{#if steps.company}Someone else can approve.{:else}When you are ready,
					<a href="/admin/people">invite people</a> or
					<a href="/admin/sign-in">connect your single sign-on</a>, and
					<a href="/admin/spaces">give each space its owners</a>. Until someone else can approve,
					you approve your own entries.{/if}
			</p>
			{#if steps.company}<span class="state">Done</span>{/if}
		</li>
	</ol>
</section>

<style>
	.first {
		padding-block: 1.25rem 0.5rem;
		border-bottom: 1px solid var(--rule);
	}

	h2 {
		font-size: var(--t-lg);
		padding-bottom: 0.5rem;
	}

	ol {
		list-style: none;
		padding: 0;
	}

	li {
		display: grid;
		grid-template-columns: var(--gutter) minmax(0, var(--measure)) auto;
		column-gap: var(--gap);
		align-items: baseline;
		padding-block: 0.6rem;
		border-top: 1px solid var(--rule-faint);
	}

	.n {
		font-weight: 700;
		color: var(--spot-text);
		font-variant-numeric: tabular-nums;
	}

	.done p,
	.done .n {
		color: var(--ink-3);
	}

	@media (max-width: 44rem) {
		li {
			grid-template-columns: 1.25rem minmax(0, 1fr) auto;
			column-gap: 0.5rem;
		}
	}
</style>
