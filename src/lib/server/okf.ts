import {
	KINDS,
	KIND_LABELS,
	type EntryContent,
	type Kind,
	type TranslationLang
} from '#lib/entry.ts';
import { serializeMemoriaMarkdown, serializeTranslation } from './memoria-md.ts';
import type { ZipFile } from './zip.ts';

/*
 * Export to the Open Knowledge Format, v0.3: a folder of Markdown files with
 * YAML front matter that other tools read. One way only: Memoria Markdown stays
 * the format entries are written in, and nothing here reads OKF back.
 * The reasons and the mapping are in docs/okf.md; the format's rules, quoted
 * below by section, at https://github.com/open-knowledge-format/open-knowledge-format
 *
 *   index.md                 the bundle: okf_version, title, description, its spaces
 *   <space>/index.md         the space's entries, by kind
 *   <space>/<slug>.md        an entry
 *   <space>/<slug>.fr.md     its French, as Memoria Markdown: without a `type`,
 *                            OKF tools skip it (§3.2) and it is not lost
 */

export const OKF_VERSION = '0.3';

/** Who confirmed an entry, as an OKF actor (§7), and when. */
export interface Verification {
	by: string;
	at: Date;
}

export interface OkfEntry {
	slug: string;
	kind: Kind;
	space: string;
	content: EntryContent;
	/** The revision on an instance; none in local mode, where git has the history. */
	revision?: number;
	verified: Verification[];
}

export interface OkfBundle {
	title: string;
	description: string;
	/** Each space's name and what it holds, by slug. */
	spaces: Map<string, { name: string; description: string }>;
}

/** index.md and log.md are reserved (§3.1); no slug has an underscore, so these are free. */
const fileName = (slug: string) =>
	slug === 'index' || slug === 'log' ? `_${slug}.md` : `${slug}.md`;

/** A JSON string is a double-quoted YAML scalar, whatever it holds. */
const quoted = (s: string) => JSON.stringify(s);

/** Text inside a Markdown link; a pipe would end the cell it may be in. */
const linkText = (s: string) => s.replace(/\\(?!\|)/g, '\\\\').replace(/[[\]]|(?<!\\)\|/g, '\\$&');

/** [[slug]] and [[slug|label]], the pipe escaped when the link is in a table. */
const WIKILINK = /\[\[([a-z0-9]+(?:-[a-z0-9]+)*)(?:\\?\|([^\]\n]{1,80}))?\]\]/g;

/** Applies `fn` to the text between code blocks and code spans, which stay as they are. */
export function outsideCode(md: string, fn: (text: string) => string) {
	const out: string[] = [];
	let text: string[] = [];
	let fence: string | null = null;
	const flush = () => {
		if (!text.length) return;
		// A code span ends at a run of backticks as long as the one that opened it.
		const parts = text.join('\n').split(/((?<!`)(`+)(?!`)[\s\S]*?(?<!`)\2(?!`))/);
		// split() gives text, the span, its backticks, text, ...
		out.push(parts.map((p, i) => (i % 3 === 0 ? fn(p) : i % 3 === 1 ? p : '')).join(''));
		text = [];
	};
	for (const line of md.split('\n')) {
		const mark = /^\s*(`{3,}|~{3,})(.*)$/.exec(line);
		if (fence) {
			out.push(line);
			if (mark && mark[1][0] === fence[0] && mark[1].length >= fence.length && !mark[2].trim())
				fence = null;
		} else if (mark && !(mark[1][0] === '`' && mark[2].includes('`'))) {
			flush();
			fence = mark[1];
			out.push(line);
		} else text.push(line);
	}
	flush();
	return out.join('\n');
}

const frontMatter = (lines: (string | null)[]) =>
	['---', ...lines.filter((l) => l !== null), '---', ''].join('\n');

/** The entries as the files of one OKF bundle, ready to zip. */
export function okfBundle(entries: OkfEntry[], bundle: OkfBundle): ZipFile[] {
	const byslug = new Map(entries.map((e) => [e.slug, e]));

	/** Links written in `space`'s folder; one to an entry that is not in the bundle stays as text. */
	const relink = (space: string, md: string) =>
		outsideCode(md, (text) =>
			text.replace(WIKILINK, (all, slug: string, label?: string) => {
				const to = byslug.get(slug);
				if (!to) return all;
				const dir = to.space === space ? '' : `../${to.space}/`;
				return `[${linkText(label ?? to.content.title)}](${dir}${fileName(slug)})`;
			})
		);

	const files: ZipFile[] = [];
	for (const e of entries) {
		const c = e.content;
		const head = frontMatter([
			`type: ${KIND_LABELS[e.kind].one}`,
			`title: ${quoted(c.title)}`,
			`description: ${quoted(c.summary)}`,
			`tags: [${c.tags.map(quoted).join(', ')}]`,
			// No `generated`: its actor must say whether a person or an agent wrote the
			// text (§7), and a revision an agent proposed is its token owner's here.
			...(e.verified.length ? ['verified:'] : []),
			...e.verified.map((v) => `  - { by: ${quoted(v.by)}, at: ${quoted(v.at.toISOString())} }`),
			e.revision ? `x-memoria-revision: ${e.revision}` : null,
			c.about ? `x-memoria-about: ${c.about}` : null,
			c.project ? `x-memoria-project: ${c.project}` : null,
			c.partOf ? `x-memoria-part-of: ${c.partOf}` : null,
			c.verifiedOn ? `x-memoria-verified-on: ${quoted(c.verifiedOn)}` : null,
			c.target ? `x-memoria-target: ${quoted(c.target)}` : null,
			e.kind === 'plan' ? `x-memoria-stage: ${c.stage ?? 'active'}` : null
		]);
		const md = serializeMemoriaMarkdown(e.kind, c, { slug: e.slug, space: e.space });
		const body = md.slice(md.indexOf('\n---\n') + 5);
		files.push({
			path: `${e.space}/${fileName(e.slug)}`,
			content: head + relink(e.space, body)
		});
		for (const [lang, t] of Object.entries(c.translations) as [
			TranslationLang,
			NonNullable<EntryContent['translations'][TranslationLang]>
		][])
			files.push({
				path: `${e.space}/${e.slug}.${lang}.md`,
				content: relink(e.space, serializeTranslation(e.kind, t, { slug: e.slug, lang }))
			});
	}

	const spaces = [...new Set(entries.map((e) => e.space))].sort();
	const root = [
		frontMatter([
			`okf_version: ${quoted(OKF_VERSION)}`,
			`title: ${quoted(bundle.title)}`,
			`description: ${quoted(bundle.description)}`
		]),
		'# Spaces',
		''
	];
	for (const slug of spaces) {
		const { name, description } = bundle.spaces.get(slug) ?? { name: slug, description: '' };
		const item = (text: string, to: string, about: string) =>
			`* [${linkText(text)}](${to})${about ? ` - ${about.replace(/\s+/g, ' ')}` : ''}`;
		root.push(item(name, `${slug}/`, description));
		// Below the root, an index.md has no front matter (§8).
		const index: string[] = [];
		for (const kind of KINDS) {
			const list = entries.filter((e) => e.space === slug && e.kind === kind);
			if (!list.length) continue;
			index.push(`# ${KIND_LABELS[kind].many}`, '');
			for (const e of list) index.push(item(e.content.title, fileName(e.slug), e.content.summary));
			index.push('');
		}
		files.push({ path: `${slug}/index.md`, content: index.join('\n') });
	}
	return [{ path: 'index.md', content: root.join('\n') + '\n' }, ...files];
}
