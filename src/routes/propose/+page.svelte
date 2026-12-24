<script lang="ts">
	import SheetHead from '#lib/components/SheetHead.svelte';
	import EntryForm from '#lib/components/EntryForm.svelte';
	import ImportPanel from '#lib/components/ImportPanel.svelte';
	import { RULE_LABELS } from '#lib/rules.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>{data.local ? 'New entry' : 'Propose an entry'} · {data.instance.name}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<SheetHead
	title={data.local ? 'New entry' : 'Propose an entry'}
	summary={data.local
		? `An article that explains the project, a recipe for a problem it hit, a standard its code follows, a skill for its agents, or a datasheet on the project or one of its features. It is saved as a file in ${data.local.dir}/, ready to commit.`
		: 'An article that explains something to people, a standard the whole organisation should follow, a recipe for a problem you solved, a skill for your agents, or a datasheet on a project or a feature. Write it the way you would want to find it at two in the morning.'}
/>

{#if data.signedIn}
	<ImportPanel error={form?.importError} />
	<EntryForm
		initial={data.initial}
		result={form}
		isNew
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
		<p>Proposing needs an account, so reviewers know who they are vouching for.</p>
		<p class="actions">
			<a class="button primary" href="/login?next=/propose">Sign in to propose</a>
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
