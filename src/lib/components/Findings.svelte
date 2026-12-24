<script lang="ts">
	import type { Finding } from '#lib/entry.ts';

	interface Props {
		findings: Finding[];
		labels: Record<string, string>;
		empty?: string;
	}

	let { findings, labels, empty = 'No findings.' }: Props = $props();

	const field = (f: string) => {
		const [name, i] = f.split('.');
		const nice: Record<string, string> = {
			title: 'Title',
			summary: 'Summary',
			environment: 'Operating conditions',
			steps: 'Procedure',
			verify: 'Verification',
			pitfalls: 'Pitfall',
			notes: 'Notes',
			tags: 'Tags'
		};
		return `${nice[name] ?? name}${i !== undefined ? ` ${Number(i) + 1}` : ''}`;
	};
</script>

{#if findings.length}
	<ol class="findings">
		{#each findings as f, i (i)}
			<li class={f.severity}>
				<p class="head">
					<span class="sev">{f.severity === 'block' ? 'Refused' : 'Flagged'}</span>
					<strong>{labels[f.rule] ?? f.rule}</strong>
					<span class="where">in {field(f.field)}</span>
				</p>
				<p class="msg">{f.message}</p>
				{#if f.excerpt}<code class="excerpt">{f.excerpt}</code>{/if}
			</li>
		{/each}
	</ol>
{:else}
	<p class="none">{empty}</p>
{/if}

<style>
	.findings {
		list-style: none;
		padding: 0;
		margin: 0;
	}

	li {
		padding-block: 0.75rem;
		border-bottom: 1px solid var(--rule-faint);
	}

	.head {
		display: flex;
		flex-wrap: wrap;
		gap: 0.15rem 0.6rem;
		align-items: baseline;
		font-size: var(--t-sm);
		padding: 0;
		color: var(--ink);
	}

	.sev {
		font-size: 0.6875rem;
		font-weight: 700;
		font-stretch: 88%;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--ink-2);
	}

	.block .sev {
		color: var(--spot-text);
	}

	.where {
		color: var(--ink-3);
	}

	.msg {
		margin-top: 0.25rem;
		font-size: var(--t-sm);
		color: var(--ink-2);
		padding: 0;
	}

	.excerpt {
		display: block;
		margin-top: 0.4rem;
		padding: 0.4rem 0.5rem;
		font-size: 0.75rem;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}

	.none {
		font-size: var(--t-sm);
		color: var(--ink-2);
		padding-block: 0.5rem;
	}
</style>
