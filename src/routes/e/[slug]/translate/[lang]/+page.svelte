<script lang="ts">
	import SheetHead from '#lib/components/SheetHead.svelte';
	import TranslationForm from '#lib/components/TranslationForm.svelte';
	import { RULE_LABELS } from '#lib/rules.ts';
	import { KIND_LABELS, LANG_NAMES } from '#lib/entry.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const into = $derived(LANG_NAMES[data.lang].english);
</script>

<svelte:head>
	<title>{into} translation: {data.original.title} · {data.instance.name}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<SheetHead
	title="{data.exists ? 'Update' : 'Write'} the {into} translation"
	small
	partno="{data.slug}.{data.lang}"
>
	{#snippet docline()}
		of r{data.base.number}{data.base.own ? ', your revision in review' : ''}
	{/snippet}
	<p class="summary">
		{#if data.behind}
			The {into} follows an older English text. Bring it in line with this one: saving marks it as up
			to date.
		{:else if data.exists}
			People who read in {into} get this text instead of the English; agents keep the English.
		{:else}
			Each field starts as the English: write over it. People who read in {into} then get this
			{KIND_LABELS[data.kind].one.toLowerCase()} in {into}; agents keep the English.
		{/if}
		<a href="/e/{data.slug}">Back to the entry</a>
	</p>
</SheetHead>

{#if data.signedIn}
	<TranslationForm
		initial={data.initial}
		result={form}
		kind={data.kind}
		lang={data.lang}
		slug={data.slug}
		original={data.original}
		immediate={data.immediate}
		labels={RULE_LABELS}
		local={data.local}
		linkables={data.linkables}
	/>
{:else}
	<div class="gate">
		<p>Translating needs an account, so reviewers know who they are vouching for.</p>
		<p class="actions">
			<a class="button primary" href="/login?next=/e/{data.slug}/translate/{data.lang}"
				>Sign in to translate</a
			>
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
