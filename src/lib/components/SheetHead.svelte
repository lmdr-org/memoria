<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		title: string;
		summary?: string;
		tags?: string[];
		partno?: string;
		/** The language of the title and summary, when it is not English. */
		lang?: string;
		small?: boolean;
		docline?: Snippet;
		side?: Snippet;
		children?: Snippet;
	}

	let {
		title,
		summary,
		tags,
		partno,
		lang,
		small = false,
		docline,
		side,
		children
	}: Props = $props();
</script>

<header class="sheet-head">
	<div>
		<h1 class:small {lang}>{title}</h1>
		{#if summary}<p class="summary" {lang}>{summary}</p>{/if}
		{#if tags?.length}
			<ul class="tags" aria-label="Tags">
				{#each tags as tag (tag)}<li><a href="/?tag={encodeURIComponent(tag)}">{tag}</a></li>{/each}
			</ul>
		{/if}
		{@render children?.()}
	</div>
	{#if partno || docline || side}
		<div class="part">
			{#if partno}<p class="partno" class:long={small || partno.length > 26}>{partno}</p>{/if}
			{#if docline}<p class="docline">{@render docline()}</p>{/if}
			{@render side?.()}
		</div>
	{/if}
</header>
