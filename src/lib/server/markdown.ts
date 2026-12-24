import { Marked, type Tokens } from 'marked';
import { createHighlighterCoreSync, createCssVariablesTheme } from 'shiki/core';
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript';
import bash from 'shiki/langs/bash.mjs';
import css from 'shiki/langs/css.mjs';
import diff from 'shiki/langs/diff.mjs';
import dockerfile from 'shiki/langs/dockerfile.mjs';
import groovy from 'shiki/langs/groovy.mjs';
import html from 'shiki/langs/html.mjs';
import ini from 'shiki/langs/ini.mjs';
import javascript from 'shiki/langs/javascript.mjs';
import json from 'shiki/langs/json.mjs';
import kotlin from 'shiki/langs/kotlin.mjs';
import nginx from 'shiki/langs/nginx.mjs';
import powershell from 'shiki/langs/powershell.mjs';
import properties from 'shiki/langs/properties.mjs';
import python from 'shiki/langs/python.mjs';
import rust from 'shiki/langs/rust.mjs';
import sql from 'shiki/langs/sql.mjs';
import svelte from 'shiki/langs/svelte.mjs';
import toml from 'shiki/langs/toml.mjs';
import typescript from 'shiki/langs/typescript.mjs';
import xml from 'shiki/langs/xml.mjs';
import yaml from 'shiki/langs/yaml.mjs';

const theme = createCssVariablesTheme({
	name: 'sheet',
	variablePrefix: '--code-',
	variableDefaults: {}
});

const highlighter = createHighlighterCoreSync({
	themes: [theme],
	langs: [
		bash,
		css,
		diff,
		dockerfile,
		groovy,
		html,
		ini,
		javascript,
		json,
		kotlin,
		nginx,
		powershell,
		properties,
		python,
		rust,
		sql,
		svelte,
		toml,
		typescript,
		xml,
		yaml
	],
	engine: createJavaScriptRegexEngine()
});

const ALIASES: Record<string, string> = {
	sh: 'bash',
	shell: 'bash',
	zsh: 'bash',
	console: 'bash',
	shellscript: 'bash',
	yml: 'yaml',
	ts: 'typescript',
	js: 'javascript',
	kt: 'kotlin',
	kts: 'kotlin',
	rs: 'rust',
	conf: 'ini',
	cfg: 'ini',
	docker: 'dockerfile',
	py: 'python',
	ps1: 'powershell',
	gradle: 'groovy',
	jsonc: 'json'
};

const loaded = new Set(highlighter.getLoadedLanguages());

const escape = (s: string) =>
	s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function safeHref(href: string) {
	const h = href.trim();
	if (/^(https?:|mailto:)/i.test(h) || /^\/(?!\/)/.test(h) || h.startsWith('#')) return h;
	return null;
}

function codeBlock(text: string, lang: string | undefined) {
	const label = (lang ?? '').trim().split(/\s+/)[0].toLowerCase();
	// Diagrams: drawn in the browser; the source stays readable if they cannot be.
	if (label === 'mermaid')
		return `<figure class="diagram" data-mermaid><pre class="diagram-src"><code>${escape(text)}</code></pre></figure>`;
	const id = ALIASES[label] ?? label;
	const body = loaded.has(id)
		? highlighter.codeToHtml(text, { lang: id, theme: 'sheet' })
		: `<pre class="shiki"><code>${escape(text)}</code></pre>`;
	// Shell is the default listing; only other languages are named.
	const caption = label && id !== 'bash' ? `<span class="code-lang">${escape(label)}</span>` : '';
	return `<div class="code">${caption}<button type="button" class="code-copy" data-copy hidden>Copy</button>${body}</div>`;
}

// [[slug]] and [[slug|label]] link entries together. Titles and missing
// targets are filled in later by resolveWikiLinks, so the rendered HTML can
// stay cached while entries come and go.
const wikiLink = {
	name: 'wikilink',
	level: 'inline' as const,
	start: (src: string) => src.indexOf('[['),
	tokenizer(src: string) {
		const m = /^\[\[([a-z0-9]+(?:-[a-z0-9]+)*)(?:\|([^\]\n]{1,80}))?\]\]/.exec(src);
		if (m) return { type: 'wikilink', raw: m[0], slug: m[1], label: m[2] };
	},
	renderer(token: Tokens.Generic) {
		const slug = token.slug as string;
		const label = token.label as string | undefined;
		return `<a href="/e/${slug}" class="wikilink" data-wiki="${slug}"${label ? '' : ' data-auto'}>${escape(label ?? slug)}</a>`;
	}
};

const marked = new Marked({
	gfm: true,
	breaks: false,
	renderer: {
		// Raw HTML is never rendered: it shows as text, so reviewers see it.
		html({ text, block }) {
			return block
				? `<p class="raw">${escape(text)}</p>`
				: `<code class="raw">${escape(text)}</code>`;
		},
		code({ text, lang }) {
			return codeBlock(text, lang);
		},
		heading({ tokens, depth }) {
			const level = Math.min(6, depth + 3);
			return `<h${level} class="subhead">${this.parser.parseInline(tokens)}</h${level}>`;
		},
		link({ href, title, tokens }) {
			const label = this.parser.parseInline(tokens);
			const safe = safeHref(href);
			if (!safe) return label;
			const external = /^https?:/i.test(safe);
			const t = title ? ` title="${escape(title)}"` : '';
			return `<a href="${escape(safe)}"${t}${external ? ' rel="nofollow ugc noopener noreferrer"' : ''}>${label}</a>`;
		},
		image({ href, text }) {
			const safe = safeHref(href);
			const label = escape(text || 'image');
			return safe
				? `<a href="${escape(safe)}" rel="nofollow ugc noopener noreferrer">[${label}]</a>`
				: label;
		}
	}
});

marked.use({ extensions: [wikiLink] });

/** Puts entry titles in unlabelled [[links]] and marks links to entries that do not exist. */
/**
 * French sets a space before : ; ! ? and inside « », and it must not break:
 * a colon never starts a line. Applied to rendered text, never inside code.
 */
export function frenchSpaces(html: string) {
	let inCode = 0;
	return html.replace(
		/(<[^>]*>)|([^<]+)/g,
		(all, tag: string | undefined, text: string | undefined) => {
			if (tag) {
				const m = /^<(\/?)(code|pre|script|style)\b/i.exec(tag);
				if (m) inCode = Math.max(0, inCode + (m[1] ? -1 : 1));
				return tag;
			}
			if (inCode) return all;
			return text!.replace(/ ([:;!?»])/g, '\u202F$1').replace(/« /g, '«\u202F');
		}
	);
}

export function resolveWikiLinks(html: string, lookup: (slug: string) => string | null) {
	if (!html.includes('data-wiki=')) return html;
	return html.replace(
		/<a href="\/e\/([a-z0-9-]+)" class="wikilink" data-wiki="[a-z0-9-]+"( data-auto)?>([^<]*)<\/a>/g,
		(_, slug: string, auto: string | undefined, label: string) => {
			const title = lookup(slug);
			if (title === null) {
				return `<a href="/propose?slug=${slug}" class="wikilink missing" title="No entry yet: propose it">${label}</a>`;
			}
			return `<a href="/e/${slug}" class="wikilink">${auto ? escape(title) : label}</a>`;
		}
	);
}

const cache = new Map<string, unknown>();

function memo<T>(key: string, make: () => T): T {
	if (cache.has(key)) return cache.get(key) as T;
	const value = make();
	if (cache.size > 2000) cache.clear();
	cache.set(key, value);
	return value;
}

// Everything below returns HTML that pages insert with {@html}. It is safe to
// do so because raw HTML is escaped above and link targets are filtered.
export function renderMarkdown(src: string) {
	if (!src) return '';
	return memo('b:' + src, () => marked.parse(src, { async: false }));
}

export function renderInline(src: string) {
	if (!src) return '';
	return memo('i:' + src, () => marked.parseInline(src, { async: false }));
}

export interface RenderedSteps {
	intro: string;
	items: string[];
	outro: string;
}

/**
 * Splits the procedure into numbered steps: the first top-level ordered list
 * becomes the steps, anything before or after it stays as prose.
 */
export function renderSteps(src: string): RenderedSteps {
	return memo('s:' + src, () => {
		const tokens = marked.lexer(src);
		const at = tokens.findIndex((t) => t.type === 'list' && (t as Tokens.List).ordered);
		if (at < 0) return { intro: marked.parser(tokens), items: [], outro: '' };
		const list = tokens[at] as Tokens.List;
		const before = tokens.slice(0, at) as typeof tokens;
		const after = tokens.slice(at + 1) as typeof tokens;
		before.links = tokens.links;
		after.links = tokens.links;
		const items = list.items.map((item) => {
			const inner = item.tokens.map((t) =>
				t.type === 'text' && 'tokens' in t
					? ({ type: 'paragraph', raw: t.raw, text: t.text, tokens: t.tokens } as Tokens.Paragraph)
					: t
			);
			return marked.parser(inner);
		});
		return { intro: marked.parser(before), items, outro: marked.parser(after) };
	});
}
