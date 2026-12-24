<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		id: string;
		num?: string | number;
		title: string;
		changed?: boolean;
		aux?: string;
		/** When the section is not in the language of the sheet around it. */
		lang?: string;
		children: Snippet;
	}

	let { id, num, title, changed = false, aux, lang, children }: Props = $props();
</script>

<section class="part-section" class:changed {id} {lang} aria-labelledby="{id}-h">
	<h2 id="{id}-h">
		<span class="num">{num ?? ''}</span>
		<span>
			{title}{#if changed}<span class="visually-hidden">
					(changed in this revision)
				</span>{/if}{#if aux}<span class="aux">{aux}</span>{/if}
		</span>
	</h2>
	{@render children()}
</section>
