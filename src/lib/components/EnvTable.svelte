<script lang="ts">
	import type { EnvRow } from '#lib/entry.ts';

	let {
		rows,
		verifiedOn,
		showVerified = true
	}: { rows: EnvRow[]; verifiedOn: string | null; showVerified?: boolean } = $props();
</script>

<div class="table-scroll">
	<table class="spec stack">
		<thead>
			<tr><th scope="col">Component</th><th scope="col">Version</th><th scope="col">Notes</th></tr>
		</thead>
		<tbody>
			{#each rows as row, i (i)}
				<tr>
					<td><strong>{row.component}</strong></td>
					<td data-label="Version">{row.version}</td>
					<td data-label={row.note ? 'Notes' : undefined} class:muted={!row.note}
						>{row.note ?? ''}</td
					>
				</tr>
			{/each}
		</tbody>
	</table>
</div>
{#if showVerified}
	<p class="verified">
		{#if verifiedOn}
			The author last ran this procedure on {verifiedOn}.
		{:else}
			The author has not reported running this procedure yet.
		{/if}
	</p>
{/if}

<style>
	.verified {
		margin-top: 0.75rem;
		font-size: var(--t-sm);
		color: var(--ink-3);
	}
</style>
