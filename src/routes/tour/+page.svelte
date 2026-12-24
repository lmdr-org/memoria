<script lang="ts">
	import { page } from '$app/state';
	import SheetHead from '#lib/components/SheetHead.svelte';
	import Section from '#lib/components/Section.svelte';
	import { copyable } from '#lib/copy.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const run = $derived(data.run);
	const name = $derived(data.instance.name);
	const origin = $derived(page.url.origin);

	// What the two commits do, beside the line of the entry that asked for it.
	const differences = [
		{
			what: 'The amount',
			without: 'A bare number',
			with: 'An integer in pence, with its currency',
			from: 'http-api-conventions',
			rule: 'R2'
		},
		{
			what: 'A request sent twice',
			without: 'Refused, with a 409',
			with: 'The first answer again, when the key comes back',
			from: 'http-api-conventions',
			rule: 'R3'
		},
		{
			what: 'An error',
			without: 'An empty 404, or a sentence',
			with: 'A problem document with a stable type',
			from: 'http-api-conventions',
			rule: 'R1'
		},
		{
			what: 'The address',
			without: '/bookings/{id}/cancel',
			with: '/bookings/{id}/cancellation',
			from: 'http-api-conventions',
			rule: 'R5',
			code: true
		}
	];
</script>

{#snippet code(lang: string, text: string)}
	<div class="code">
		<span class="code-lang">{lang}</span><button type="button" class="code-copy" data-copy hidden>
			Copy
		</button>
		<pre><code>{text}</code></pre>
	</div>
{/snippet}

<svelte:head><title>What an agent gets · {name}</title></svelte:head>

<SheetHead
	title="What an agent gets"
	summary="{name} does not exist. Its projects and its rules were written to show, in a minute, what changes when an agent can read them."
/>

<div class="sheet wide">
	<div class="body" {@attach copyable}>
		<Section id="request" num="1" title="One request, two agents">
			<p class="lead">
				The same agent got the same request, twice, on the same small repository. Its code shows
				bookings and says nothing of how {name} refunds them. The second time, its
				<code>CLAUDE.md</code> pointed to this Memoria.
			</p>
			<blockquote>{run.request}</blockquote>
			<p class="lead">Both wrote the endpoint, tested it and committed it. Their refunds differ.</p>

			<h3 class="sub">Without Memoria</h3>
			<p class="lead">
				It found no refund rule in the repository, so, in its own words, it “made one up”: the whole
				fare, until departure.
			</p>
			{@render code('typescript', run.without.refund)}

			<h3 class="sub">With Memoria</h3>
			<p class="lead">
				It read the rule in the <a href="/e/booking-api">Booking API’s datasheet</a>, down to which
				way a half penny goes.
			</p>
			{@render code('typescript', run.with.refund)}
		</Section>

		<Section id="rest" num="2" title="What else changed">
			<p class="lead">
				Nobody asked for these. Each comes from a <a href="/e/http-api-conventions">standard</a> the team
				had written once and approved.
			</p>
			<table class="spec stack">
				<thead>
					<tr>
						<th scope="col"><span class="visually-hidden">Point</span></th>
						<th scope="col">Without</th>
						<th scope="col">With</th>
						<th scope="col">Asked by</th>
					</tr>
				</thead>
				<tbody>
					{#each differences as d (d.what)}
						<tr>
							<td class="what">{d.what}</td>
							<td data-label="Without">
								{#if d.code}<code>{d.without}</code>{:else}{d.without}{/if}
							</td>
							<td data-label="With">
								{#if d.code}<code>{d.with}</code>{:else}{d.with}{/if}
							</td>
							<td data-label="Asked by">
								<a class="nowrap" href="/e/{d.from}#rule-{d.rule.toLowerCase()}">
									{d.from}
									{d.rule}
								</a>
							</td>
						</tr>
					{/each}
					<tr>
						<td class="what">The commit</td>
						<td data-label="Without">{run.without.commit}</td>
						<td data-label="With">{run.with.commit}</td>
						<td data-label="Asked by">
							<a class="nowrap" href="/e/conventional-commits#rule-r1">conventional-commits R1</a>
						</td>
					</tr>
				</tbody>
			</table>
			<details class="more">
				<summary>The two commits, whole</summary>
				{@render code('Without Memoria', run.without.diff)}
				{@render code('With Memoria', run.with.diff)}
			</details>
			<p class="muted small">
				Reading has a price: {run.with.seconds} s and ${run.with.dollars.toFixed(2)}, against
				{run.without.seconds} s and ${run.without.dollars.toFixed(2)}. One run each, recorded on
				{run.date} with {run.model} in Claude Code: it shows what happens, it does not measure how often.
			</p>
		</Section>

		<Section id="read" num="3" title="What it had read">
			<p class="lead">
				Its first call was <code>context</code>, with the project’s name. The answer holds the
				project’s facts, its open tasks and the rules that apply to its stack, in {data.tokens} tokens.
				A person approves every entry before an agent gets it.
			</p>
			<details class="more">
				<summary>The whole answer</summary>
				{@render code('markdown', data.context)}
			</details>
		</Section>

		<Section id="try" num="4" title="Try it with your agent">
			<p class="lead">
				This demonstration answers any agent, without an account or a token. In Claude Code:
			</p>
			{@render code('sh', `claude mcp add --transport http ${data.server} ${origin}/mcp`)}
			<p class="lead">Then ask it:</p>
			{@render code(
				'text',
				`How does ${name} refund a cancelled booking, and which standards apply to its Booking API?`
			)}
			<p class="lead">Or without an agent:</p>
			{@render code('sh', `curl -fsS "${origin}/context.md?project=booking-api"`)}
			<p class="muted small">
				Codex, VS Code, Cursor and the others are under <a href="/connect">Connect an agent</a>.
			</p>
		</Section>

		<Section id="around" num="5" title="Look around">
			<ul class="around">
				<li><a href="/">The library</a>: standards, recipes, skills, datasheets and articles.</li>
				<li>
					<a href="/projects">The projects</a>, and
					<a href="/graph">how they depend on each other</a>.
				</li>
				<li>
					<a href="/review">What waits for review</a>, with one entry the automated checks flagged.
				</li>
				<li><a href="/about">How it works</a>, and how entries are written and approved.</li>
			</ul>
		</Section>
	</div>
</div>

<style>
	.lead {
		max-width: var(--measure);
		margin-bottom: 0.25rem;
	}

	blockquote {
		max-width: var(--measure);
		margin-block: 0.9rem;
		font-size: var(--t-lg);
		line-height: 1.4;
		color: var(--ink);
	}

	.sub {
		margin-top: 1.75rem;
		font-size: var(--t-base);
	}

	.code + .lead {
		margin-top: 1.25rem;
	}

	.code pre {
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}

	.spec {
		margin-top: 1rem;
	}

	.what {
		font-weight: 600;
		color: var(--ink);
	}

	.more {
		margin-top: 1rem;
	}

	.more summary {
		width: fit-content;
		cursor: pointer;
		font-weight: 600;
		font-size: var(--t-sm);
	}

	.small {
		margin-top: 0.75rem;
		font-size: var(--t-sm);
	}

	.around {
		max-width: var(--measure);
	}

	.around li + li {
		margin-top: 0.4rem;
	}
</style>
