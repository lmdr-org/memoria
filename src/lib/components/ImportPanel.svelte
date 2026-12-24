<script lang="ts">
	interface Props {
		/** The revision the editor started from, kept when the text names none. */
		base?: string;
		/** On an edit page: the entry whose source can be downloaded. */
		slug?: string;
		error?: string | null;
	}

	let { base = '', slug, error = null }: Props = $props();

	const sample =
		'---\nkind: recipe\ntitle: …\nsummary: …\ntags: [tag]\n---\n\n## Procedure\n\n1. …';
</script>

<!-- A plain form on purpose: the page comes back with the editor filled. -->
<details class="import" open={!!error}>
	<summary>Import Markdown</summary>
	<form method="POST" action="?/import" enctype="multipart/form-data">
		<input type="hidden" name="base" value={base} />
		<p class="hint">
			One entry in <a href="/about#markdown">Memoria Markdown</a>: front matter, then
			<code>##</code> sections. {#if slug}Start from
				<a href="/e/{slug}/source.md" download="{slug}.md">this entry’s source</a>.{/if}
			It fills the form below; nothing is filed until you submit.
		</p>
		<div class="field">
			<label for="import-file">A file</label>
			<input
				id="import-file"
				type="file"
				name="file"
				accept=".md,.markdown,text/markdown,text/plain"
			/>
		</div>
		<div class="field">
			<label for="import-text">Or the text</label>
			<textarea
				id="import-text"
				name="markdown"
				rows="8"
				spellcheck="false"
				aria-invalid={error ? 'true' : undefined}
				aria-describedby={error ? 'import-error' : undefined}
				placeholder={sample}></textarea>
		</div>
		{#if error}<p class="error" id="import-error" role="alert">{error}</p>{/if}
		<p><button class="button" type="submit">Fill the form</button></p>
	</form>
</details>

<style>
	.import {
		padding-block: 0.875rem;
		border-bottom: 1px solid var(--rule);
		font-size: var(--t-sm);
	}

	summary {
		width: fit-content;
		list-style: none;
		cursor: pointer;
		font-weight: 600;
		text-decoration: underline;
		text-decoration-color: var(--rule);
		text-underline-offset: 0.2em;
	}

	summary::-webkit-details-marker {
		display: none;
	}

	summary:hover {
		text-decoration-color: var(--spot);
	}

	form {
		display: grid;
		gap: 1.25rem;
		max-width: var(--measure);
		padding-block: 1.25rem 0.5rem;
	}

	.hint {
		color: var(--ink-2);
	}

	.field + .field {
		margin-top: 0;
	}

	textarea {
		min-height: 10rem;
	}

	.error {
		color: var(--spot-text);
		font-weight: 600;
	}
</style>
