<script lang="ts">
	import SheetHead from '#lib/components/SheetHead.svelte';
	import EntryForm from '#lib/components/EntryForm.svelte';
	import ImportPanel from '#lib/components/ImportPanel.svelte';
	import { RULE_LABELS } from '#lib/rules.ts';
	import { KIND_LABELS } from '#lib/entry.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>Edit: {data.base.title} · {data.instance.name}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<SheetHead title="Edit this {KIND_LABELS[data.kind].one.toLowerCase()}" small partno={data.slug}>
	{#snippet docline()}
		based on r{data.base.number}{data.base.own ? ', your revision in review' : ''}
	{/snippet}
	<p class="summary">
		{#if data.base.own}
			You already have a revision of this entry in review. Submitting replaces it.
		{:else}
			Your edit becomes a new revision. If someone else changes the entry meanwhile, you will be
			told before anything is overwritten.
		{/if}
		<a href="/e/{data.slug}">Back to the entry</a>
	</p>
</SheetHead>

{#if data.signedIn}
	<ImportPanel base={data.initial.base} slug={data.slug} error={form?.importError} />
	<EntryForm
		initial={data.initial}
		result={form}
		isNew={false}
		spaces={data.spaces}
		quorum={data.quorum}
		recipeImmediate={data.recipeImmediate}
		labels={RULE_LABELS}
		local={data.local}
		projects={data.projects}
		linkables={data.linkables}
	/>
{:else}
	<div class="gate">
		<p>Editing needs an account, so reviewers know who they are vouching for.</p>
		<p class="actions">
			<a class="button primary" href="/login?next=/e/{data.slug}/edit">Sign in to edit</a>
		</p>
	</div>
{/if}

<style>
	.gate {
		padding-top: 2rem;
		max-width: var(--measure);
	}

	.gate .actions {
		margin-top: 1.25rem;
	}
</style>
