<script lang="ts">
	interface RenderedFile {
		path: string;
		html: string;
		tokens: number;
	}

	let { slug, files, served }: { slug: string; files: RenderedFile[]; served: boolean } = $props();
</script>

<ol class="files">
	{#each files as f (f.path)}
		<li>
			<p class="path">
				<code>{f.path}</code>
				<span class="muted">{f.tokens.toLocaleString('en')} tokens</span>
				{#if served}<a href="/e/{slug}/files/{f.path}">Raw</a>{/if}
			</p>
			<div class="prose">{@html f.html}</div>
		</li>
	{/each}
</ol>

<style>
	.files {
		list-style: none;
		padding: 0;
	}

	li + li {
		margin-top: 1.5rem;
	}

	.path {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 1rem;
		align-items: baseline;
		font-size: var(--t-sm);
	}

	.path code {
		font-weight: 600;
		background: none;
		padding: 0;
	}

	.prose :global(.code) {
		margin-top: 0.4rem;
	}

	.prose :global(pre) {
		max-height: 28rem;
	}
</style>
