<script lang="ts">
	import { untrack } from 'svelte';
	import type { Attachment } from 'svelte/attachments';
	import type { EditorView } from '@codemirror/view';
	import type { Command, Linkable } from '#lib/markdown-editor.ts';
	import { diagrams } from '#lib/diagrams.ts';

	interface Props {
		value: string;
		name: string;
		id: string;
		/** The heading that names the field. */
		labelledby: string;
		describedby?: string;
		invalid?: boolean;
		linkables: Linkable[];
	}

	let {
		value = $bindable(),
		name,
		id,
		labelledby,
		describedby,
		invalid = false,
		linkables
	}: Props = $props();

	type Mode = 'write' | 'preview' | 'split';
	let mode = $state<Mode>('write');
	let view = $state<EditorView | null>(null);
	let run = $state<((view: EditorView, command: Command) => void) | null>(null);
	let preview = $state<{
		lead: string;
		parts: { id: string; title: string; html: string }[];
	} | null>(null);
	let previewError = $state('');
	let version = $state(0);
	let pane = $state<HTMLElement | null>(null);

	const TOOLS: { command: Command; label: string; title: string }[] = [
		{ command: 'h2', label: 'Section', title: 'A ## heading: a numbered section of the article' },
		{ command: 'h3', label: 'Subsection', title: 'A ### heading inside a section' },
		{ command: 'bold', label: 'Bold', title: 'Bold (Ctrl+B)' },
		{ command: 'italic', label: 'Italic', title: 'Italic (Ctrl+I)' },
		{ command: 'link', label: 'Link', title: 'A link to a web page (Ctrl+K)' },
		{ command: 'entry', label: 'Entry link', title: 'A [[link]] to another entry: type to search' },
		{ command: 'ul', label: 'List', title: 'A bulleted list' },
		{ command: 'ol', label: 'Numbered', title: 'A numbered list' },
		{ command: 'code', label: 'Code', title: 'Inline code' },
		{ command: 'block', label: 'Listing', title: 'A code listing' },
		{ command: 'table', label: 'Table', title: 'A table' },
		{ command: 'diagram', label: 'Diagram', title: 'A Mermaid diagram' }
	];

	const words = $derived(value.trim() ? value.trim().split(/\s+/).length : 0);

	// CodeMirror replaces the textarea once it has loaded; until then, and
	// without JavaScript, the textarea is the editor.
	const editor: Attachment<HTMLElement> = (host) => {
		let cancelled = false;
		let created: EditorView | null = null;
		(async () => {
			const m = await import('#lib/markdown-editor.ts');
			if (cancelled) return;
			const attributes: Record<string, string> = { 'aria-labelledby': labelledby };
			if (describedby) attributes['aria-describedby'] = describedby;
			if (invalid) attributes['aria-invalid'] = 'true';
			created = m.createEditor({
				parent: host,
				doc: value,
				linkables,
				attributes,
				placeholder:
					'Start with a lead: what it is, who it is for, why it exists. Then a ## heading for each part.',
				onChange: (doc) => (value = doc)
			});
			// Side by side, the preview follows the source.
			created.scrollDOM.addEventListener('scroll', () => {
				if (mode !== 'split' || !pane || !created) return;
				const s = created.scrollDOM;
				const ratio = s.scrollTop / Math.max(1, s.scrollHeight - s.clientHeight);
				pane.scrollTop = ratio * (pane.scrollHeight - pane.clientHeight);
			});
			run = m.run;
			view = created;
			if (matchMedia('(min-width: 68rem)').matches) mode = 'split';
		})();
		return () => {
			cancelled = true;
			created?.destroy();
		};
	};

	const paneRef: Attachment<HTMLElement> = (node) => {
		pane = node;
		return () => (pane = null);
	};

	// The preview is the server's rendering, the same as the page's.
	$effect(() => {
		if (mode === 'write') return;
		const markdown = value;
		const ctrl = new AbortController();
		const timer = setTimeout(
			async () => {
				try {
					const res = await fetch('/api/preview', {
						method: 'POST',
						headers: { 'content-type': 'application/json' },
						body: JSON.stringify({ markdown }),
						signal: ctrl.signal
					});
					const json = await res.json();
					if (!res.ok) {
						previewError = json.error ?? 'The preview failed.';
						return;
					}
					preview = json;
					previewError = '';
					version++;
				} catch {
					if (!ctrl.signal.aborted) previewError = 'The preview could not be loaded.';
				}
			},
			// The first rendering at once, then after a pause in typing.
			untrack(() => preview) ? 350 : 0
		);
		return () => {
			clearTimeout(timer);
			ctrl.abort();
		};
	});

	function tool(command: Command) {
		if (view && run) run(view, command);
	}
</script>

<div class="article-editor" data-mode={mode}>
	{#if view}
		<div class="bar">
			<div class="tools" role="toolbar" aria-label="Formatting" aria-controls={id}>
				{#each TOOLS as t (t.command)}
					<button
						type="button"
						class="tool"
						title={t.title}
						disabled={mode === 'preview'}
						onclick={() => tool(t.command)}
					>
						{t.label}
					</button>
				{/each}
			</div>
			<div class="modes" role="group" aria-label="View">
				<button type="button" aria-pressed={mode === 'write'} onclick={() => (mode = 'write')}>
					Write
				</button>
				<button type="button" aria-pressed={mode === 'preview'} onclick={() => (mode = 'preview')}>
					Preview
				</button>
				<button
					type="button"
					class="split-mode"
					aria-pressed={mode === 'split'}
					onclick={() => (mode = 'split')}
				>
					Side by side
				</button>
			</div>
		</div>
	{/if}

	<div class="panes">
		<div class="source" hidden={mode === 'preview'}>
			<textarea
				{id}
				{name}
				bind:value
				rows="24"
				hidden={!!view}
				aria-labelledby={labelledby}
				aria-describedby={describedby}
				aria-invalid={invalid ? 'true' : undefined}></textarea>
			<div class="cm-host" {@attach editor}></div>
		</div>
		{#if mode !== 'write'}
			<div class="preview" {@attach paneRef} aria-live="polite" aria-busy={!preview}>
				<p class="pane-label">Preview</p>
				{#if previewError}
					<p class="error">{previewError}</p>
				{:else if preview}
					{#key version}
						<div {@attach diagrams(version)}>
							{#if preview.lead}<div class="prose lead">{@html preview.lead}</div>{/if}
							{#each preview.parts as p, i (p.id)}
								<section class="pv-part">
									<h2><span class="num">{i + 1}</span>{p.title}</h2>
									<div class="prose">{@html p.html}</div>
								</section>
							{/each}
							{#if !preview.lead && !preview.parts.length}
								<p class="muted">Nothing to show yet.</p>
							{/if}
						</div>
					{/key}
				{:else}
					<p class="muted">Rendering…</p>
				{/if}
			</div>
		{/if}
	</div>

	<p class="status">
		{words.toLocaleString('en')}
		{words === 1 ? 'word' : 'words'} · Markdown: <code>##</code> starts a numbered section,
		<code>[[</code> links an entry{#if view}, Ctrl+B, Ctrl+I and Ctrl+K format{/if}.
	</p>
</div>

<style>
	.bar {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: end;
		gap: 0.5rem 2rem;
		border-bottom: 1px solid var(--rule);
		margin-bottom: 0.75rem;
	}

	.tools {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 1rem;
		padding-bottom: 0.5rem;
	}

	.tool {
		padding: 0.25rem 0;
		border: 0;
		background: none;
		font: inherit;
		font-size: var(--t-sm);
		font-weight: 600;
		color: var(--ink-2);
		cursor: pointer;
		text-decoration: underline;
		text-decoration-color: transparent;
		text-underline-offset: 0.25em;
	}

	.tool:hover:not(:disabled) {
		color: var(--ink);
		text-decoration-color: var(--spot);
	}

	.tool:disabled {
		opacity: 0.45;
		cursor: not-allowed;
	}

	/* The view switch reads as tabs: a 2px ink underline sits on the rule. */
	.modes {
		display: flex;
		gap: 1.5rem;
	}

	.modes button {
		padding: 0.25rem 0 0.5rem;
		margin-bottom: -1px;
		border: 0;
		border-bottom: 2px solid transparent;
		background: none;
		font: inherit;
		font-size: var(--t-sm);
		font-weight: 600;
		color: var(--ink-2);
		cursor: pointer;
	}

	.modes button:hover {
		color: var(--ink);
	}

	.modes button[aria-pressed='true'] {
		color: var(--ink);
		border-bottom-color: var(--ink);
	}

	.panes {
		display: grid;
		gap: 2rem;
	}

	[data-mode='split'] .panes {
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
	}

	textarea {
		width: 100%;
		min-height: 28rem;
	}

	.preview {
		min-width: 0;
		border-top: 1px solid var(--ink);
	}

	[data-mode='split'] .preview {
		max-height: 75vh;
		overflow-y: auto;
		scrollbar-width: thin;
	}

	.pane-label {
		font-size: var(--t-xs);
		font-weight: 650;
		font-stretch: 88%;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		color: var(--ink-3);
		padding: 0.5rem 0 1rem;
	}

	.lead {
		margin-bottom: 1.5rem;
	}

	.pv-part + .pv-part,
	.lead + .pv-part {
		margin-top: 1.75rem;
	}

	.pv-part h2 {
		display: flex;
		gap: 0.75rem;
		align-items: baseline;
		font-size: var(--t-lg);
		line-height: 1.25;
		padding-bottom: 0.75rem;
	}

	.pv-part .num {
		color: var(--spot-text);
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}

	.status {
		margin-top: 0.5rem;
		font-size: var(--t-sm);
		color: var(--ink-3);
	}

	.error {
		color: var(--spot-text);
		font-weight: 600;
		font-size: var(--t-sm);
	}

	/* Side by side needs the width; below it, Write and Preview take turns. */
	@media (max-width: 68rem) {
		.split-mode {
			display: none;
		}

		[data-mode='split'] .panes {
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
