import { EditorState, type ChangeSpec } from '@codemirror/state';
import { EditorView, drawSelection, keymap, placeholder } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { markdown, markdownLanguage } from '@codemirror/lang-markdown';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import {
	autocompletion,
	completionKeymap,
	startCompletion,
	type Completion,
	type CompletionContext
} from '@codemirror/autocomplete';
import { tags as t } from '@lezer/highlight';

/*
 * The article editor: Markdown source in CodeMirror, set in the sheet's ink.
 * Loaded only by the editor, in the browser; the textarea it replaces keeps
 * the form working without it.
 */

export interface Linkable {
	slug: string;
	title: string;
}

export type Command =
	| 'h2'
	| 'h3'
	| 'bold'
	| 'italic'
	| 'link'
	| 'entry'
	| 'ul'
	| 'ol'
	| 'code'
	| 'block'
	| 'table'
	| 'diagram';

// Near-monochrome, like the code listings: weight and the third ink do the work.
const highlight = HighlightStyle.define([
	{ tag: t.heading1, fontWeight: '750', fontSize: '1.15em' },
	{ tag: t.heading2, fontWeight: '750', fontSize: '1.1em' },
	{ tag: [t.heading3, t.heading4, t.heading5, t.heading6], fontWeight: '700' },
	{ tag: t.strong, fontWeight: '700' },
	{ tag: t.emphasis, fontStyle: 'italic' },
	{ tag: t.strikethrough, textDecoration: 'line-through' },
	{ tag: [t.link, t.url], color: 'var(--ink-2)', textDecoration: 'underline' },
	{ tag: t.monospace, backgroundColor: 'var(--wash)' },
	{ tag: t.quote, color: 'var(--ink-2)' },
	{ tag: [t.processingInstruction, t.meta, t.contentSeparator, t.labelName], color: 'var(--ink-3)' }
]);

const theme = EditorView.theme({
	'&': {
		color: 'var(--ink)',
		backgroundColor: 'var(--paper)',
		border: '1px solid var(--ink-3)',
		fontSize: 'var(--t-sm)',
		maxHeight: '75vh'
	},
	'&:hover': { borderColor: 'var(--ink)' },
	'&.cm-focused': { outline: '2px solid var(--ink)', outlineOffset: '0' },
	'.cm-scroller': {
		fontFamily: 'var(--mono)',
		lineHeight: '1.6',
		overflow: 'auto',
		scrollbarWidth: 'thin'
	},
	'.cm-content': {
		minHeight: '28rem',
		padding: '0.75rem 0',
		caretColor: 'var(--ink)',
		fontVariantLigatures: 'none'
	},
	'.cm-line': { padding: '0 0.85rem' },
	'.cm-cursor, .cm-dropCursor': { borderLeftColor: 'var(--ink)', borderLeftWidth: '2px' },
	'&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground':
		{ backgroundColor: 'color-mix(in srgb, var(--spot) 24%, transparent)' },
	'.cm-placeholder': { color: 'var(--ink-3)', fontFamily: 'var(--sans)' },
	'.cm-tooltip': {
		border: '1px solid var(--ink)',
		backgroundColor: 'var(--paper)',
		color: 'var(--ink)',
		borderRadius: '0'
	},
	'.cm-tooltip.cm-tooltip-autocomplete > ul': {
		fontFamily: 'var(--mono)',
		fontSize: 'var(--t-sm)',
		maxHeight: '16rem'
	},
	'.cm-tooltip.cm-tooltip-autocomplete > ul > li': { padding: '0.25rem 0.6rem' },
	'.cm-tooltip.cm-tooltip-autocomplete > ul > li[aria-selected]': {
		backgroundColor: 'var(--ink)',
		color: 'var(--paper)'
	},
	'.cm-completionDetail': {
		fontFamily: 'var(--sans)',
		fontStyle: 'normal',
		marginLeft: '0.75rem',
		opacity: '0.8'
	}
});

/** [[ opens the entries to link to, by slug, with their titles beside them. */
function entryLinks(linkables: Linkable[]) {
	const options: Completion[] = linkables.map((e) => ({
		label: e.slug,
		detail: e.title,
		apply: (view, _c, from, to) => {
			const closed = /^(\||\]\])/.test(view.state.sliceDoc(to, to + 2));
			const insert = closed ? e.slug : `${e.slug}]]`;
			view.dispatch({
				changes: { from, to, insert },
				selection: { anchor: from + insert.length }
			});
		}
	}));
	return (context: CompletionContext) => {
		const m = context.matchBefore(/\[\[[a-z0-9-]*/);
		if (!m) return null;
		return { from: m.from + 2, options, validFor: /^[a-z0-9-]*$/ };
	};
}

function wrap(view: EditorView, before: string, after: string, fallback: string) {
	const { from, to } = view.state.selection.main;
	const text = view.state.sliceDoc(from, to) || fallback;
	view.dispatch({
		changes: { from, to, insert: before + text + after },
		selection: { anchor: from + before.length, head: from + before.length + text.length }
	});
}

/** Puts a marker at the start of each selected line, in place of the one there. */
function prefixLines(view: EditorView, marker: (i: number) => string) {
	const { from, to } = view.state.selection.main;
	const doc = view.state.doc;
	const changes: ChangeSpec[] = [];
	const last = doc.lineAt(to).number;
	for (let n = doc.lineAt(from).number, i = 0; n <= last; n++, i++) {
		const line = doc.line(n);
		const m = /^(#{1,6}\s+|[-*+]\s+|\d+[.)]\s+)/.exec(line.text);
		changes.push({ from: line.from, to: line.from + (m?.[0].length ?? 0), insert: marker(i) });
	}
	// The cursor stays after the marker, so typing goes into the heading or item.
	const set = view.state.changes(changes);
	view.dispatch({ changes: set, selection: view.state.selection.map(set, 1) });
}

/** Inserts a block on lines of its own, selecting the part to type over. */
function block(view: EditorView, before: string, middle: string, after: string) {
	const { from, to } = view.state.selection.main;
	const doc = view.state.doc;
	const line = doc.lineAt(from);
	const text = view.state.sliceDoc(from, to) || middle;
	const lead =
		from === line.from
			? line.number > 1 && doc.line(line.number - 1).text.trim()
				? '\n'
				: ''
			: '\n\n';
	const insert = `${lead}${before}${text}${after}\n`;
	const start = from + lead.length + before.length;
	view.dispatch({
		changes: { from, to, insert },
		selection: { anchor: start, head: start + text.length }
	});
}

export function run(view: EditorView, command: Command) {
	switch (command) {
		case 'h2':
			prefixLines(view, () => '## ');
			break;
		case 'h3':
			prefixLines(view, () => '### ');
			break;
		case 'bold':
			wrap(view, '**', '**', 'bold text');
			break;
		case 'italic':
			wrap(view, '_', '_', 'emphasis');
			break;
		case 'link': {
			const { from, to } = view.state.selection.main;
			const text = view.state.sliceDoc(from, to) || 'text';
			const url = 'https://';
			view.dispatch({
				changes: { from, to, insert: `[${text}](${url})` },
				selection: { anchor: from + text.length + 3, head: from + text.length + 3 + url.length }
			});
			break;
		}
		case 'entry': {
			const { from, to } = view.state.selection.main;
			const label = view.state.sliceDoc(from, to);
			const insert = label ? `[[|${label}]]` : '[[';
			view.dispatch({ changes: { from, to, insert }, selection: { anchor: from + 2 } });
			startCompletion(view);
			break;
		}
		case 'ul':
			prefixLines(view, () => '- ');
			break;
		case 'ol':
			prefixLines(view, (i) => `${i + 1}. `);
			break;
		case 'code':
			wrap(view, '`', '`', 'code');
			break;
		case 'block':
			block(view, '```sh\n', 'command', '\n```');
			break;
		case 'table':
			block(view, '| ', 'Column', ' | Column |\n| --- | --- |\n| Cell | Cell |');
			break;
		case 'diagram':
			block(view, '```mermaid\nflowchart LR\n  ', 'A[One] --> B[Two]', '\n```');
			break;
	}
	view.focus();
}

export function createEditor(opts: {
	parent: HTMLElement;
	doc: string;
	linkables: Linkable[];
	attributes: Record<string, string>;
	placeholder: string;
	onChange: (doc: string) => void;
}) {
	const shortcut = (command: Command) => (view: EditorView) => {
		run(view, command);
		return true;
	};
	return new EditorView({
		parent: opts.parent,
		state: EditorState.create({
			doc: opts.doc,
			extensions: [
				history(),
				drawSelection(),
				EditorView.lineWrapping,
				markdown({ base: markdownLanguage }),
				syntaxHighlighting(highlight),
				autocompletion({ override: [entryLinks(opts.linkables)], icons: false }),
				placeholder(opts.placeholder),
				keymap.of([
					{ key: 'Mod-b', run: shortcut('bold') },
					{ key: 'Mod-i', run: shortcut('italic') },
					{ key: 'Mod-k', run: shortcut('link') },
					...completionKeymap,
					...defaultKeymap,
					...historyKeymap,
					indentWithTab
				]),
				EditorView.contentAttributes.of(opts.attributes),
				EditorView.updateListener.of((u) => {
					if (u.docChanged) opts.onChange(u.state.doc.toString());
				}),
				theme
			]
		})
	});
}
