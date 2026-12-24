<script lang="ts">
	import { goto } from '$app/navigation';

	interface Props {
		tags: { tag: string; n: number }[];
		/** Where a tag leads: the listing filtered by it. */
		hrefFor: (tag: string) => string;
		/** Filters kept when the form is sent without JavaScript. */
		keep: Record<string, string | null>;
	}

	let { tags, hrefFor, keep }: Props = $props();

	let query = $state('');
	let open = $state(false);
	let active = $state(-1);
	let list = $state<HTMLElement | null>(null);

	// Tags that start with what is typed come first, then those that contain it.
	const matches = $derived.by(() => {
		const q = query.trim().toLowerCase();
		if (!q) return tags;
		const starts = tags.filter((t) => t.tag.startsWith(q));
		const contains = tags.filter((t) => !t.tag.startsWith(q) && t.tag.includes(q));
		return [...starts, ...contains];
	});

	function move(to: number) {
		open = true;
		active = Math.max(0, Math.min(matches.length - 1, to));
		list?.querySelector(`#tag-opt-${active}`)?.scrollIntoView({ block: 'nearest' });
	}

	function choose(tag: string) {
		open = false;
		query = '';
		goto(hrefFor(tag));
	}

	function keydown(e: KeyboardEvent) {
		if (e.key === 'ArrowDown') {
			e.preventDefault();
			move(open ? active + 1 : 0);
		} else if (e.key === 'ArrowUp') {
			e.preventDefault();
			move(active - 1);
		} else if (e.key === 'Enter' && open && matches[active]) {
			e.preventDefault();
			choose(matches[active].tag);
		} else if (e.key === 'Escape' && open) {
			e.preventDefault();
			open = false;
		}
	}
</script>

<form class="tag-picker" method="GET" action="/" role="search">
	{#each Object.entries(keep) as [name, value] (name)}
		{#if value}<input type="hidden" {name} {value} />{/if}
	{/each}
	<label for="tag-find" class="visually-hidden">Find a tag</label>
	<input
		id="tag-find"
		name="tag"
		type="search"
		autocomplete="off"
		spellcheck="false"
		placeholder="All {tags.length} tags"
		role="combobox"
		aria-expanded={open}
		aria-controls="tag-options"
		aria-autocomplete="list"
		aria-activedescendant={open && active >= 0 ? `tag-opt-${active}` : undefined}
		bind:value={query}
		onfocus={() => (open = true)}
		onclick={() => (open = true)}
		onblur={() => (open = false)}
		oninput={() => {
			open = true;
			active = query.trim() && matches.length ? 0 : -1;
		}}
		onkeydown={keydown}
	/>
	{#if open}
		<!-- Pressing an option must not blur the field first, or it would close. -->
		<ul
			id="tag-options"
			role="listbox"
			aria-label="Tags"
			bind:this={list}
			onpointerdown={(e) => e.preventDefault()}
		>
			{#each matches as t, i (t.tag)}
				<li
					id="tag-opt-{i}"
					role="option"
					aria-selected={i === active}
					onclick={() => choose(t.tag)}
					onpointermove={() => (active = i)}
					onkeydown={() => {}}
				>
					<span>{t.tag}</span><span class="n">{t.n}</span>
				</li>
			{:else}
				<li class="none" role="option" aria-selected="false" aria-disabled="true">
					No tag contains “{query.trim()}”
				</li>
			{/each}
		</ul>
	{/if}
</form>

<style>
	.tag-picker {
		position: relative;
		display: inline-block;
		width: 13rem;
		max-width: 100%;
	}

	.tag-picker input {
		min-height: 2rem;
		padding: 0.25rem 0.5rem;
		font-size: var(--t-sm);
	}

	/* As the editor's completion list: square, ink-bordered, the chosen row inverted. */
	ul {
		position: absolute;
		top: calc(100% - 1px);
		left: 0;
		z-index: 10;
		width: max(100%, 16rem);
		max-height: 20rem;
		overflow-y: auto;
		margin: 0;
		padding: 0;
		list-style: none;
		border: 1px solid var(--ink);
		background: var(--paper);
		scrollbar-width: thin;
	}

	li {
		display: flex;
		justify-content: space-between;
		gap: 1rem;
		padding: 0.3rem 0.6rem;
		font-size: var(--t-sm);
		color: var(--ink);
		cursor: pointer;
	}

	li[aria-selected='true'] {
		background: var(--ink);
		color: var(--paper);
	}

	.n {
		color: var(--ink-3);
		font-variant-numeric: tabular-nums;
	}

	li[aria-selected='true'] .n {
		color: inherit;
		opacity: 0.75;
	}

	li.none {
		color: var(--ink-3);
		cursor: default;
	}
</style>
