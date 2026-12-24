import {
	FIELD_LABELS,
	KIND_FIELDS,
	SHEET_WORDS,
	fieldLabel,
	isTranslationLang,
	type EntryContent,
	type EnvRow,
	type Kind,
	type Pitfall,
	type Rule,
	type RuleLevel,
	type SkillFile,
	type Stage,
	type Task,
	type Translation,
	type TranslationLang
} from '#lib/entry.ts';
import { splitFrontMatter } from './front-matter.ts';

/*
 * Memoria Markdown: one entry as a readable Markdown document, for import and
 * export. It round-trips: what `serialize` writes, `parse` reads back unchanged.
 *
 *   ---
 *   kind: recipe              article | recipe | standard | skill | datasheet | plan
 *   slug: proxmox-vm-grow-disk
 *   space: infra
 *   title: Add disk space to a Proxmox VM without reinstalling
 *   summary: One or two sentences.
 *   tags: proxmox, lvm
 *   verified_on: 2026-10-20   optional: the day it last worked
 *   revision: 3               export only: the revision this text started from
 *   message: What changed     optional: the line for the revision history
 *   ---
 *
 *   ## Applies to             a table: Component | Version | Notes
 *   ## When to use            skills
 *   ## Steps                  recipes (skills: ## Instructions)
 *   ## Verify
 *   ## Rules                  standards: "- MUST: …", "- SHOULD: …", "- MAY: …"
 *   ## Examples               standards
 *   ## Pitfalls               "### symptom", then "Cause: …" and "Fix: …"
 *   ## Notes                  standards: ## Rationale and exceptions
 *   ## File: templates/x.yml  skills: one fenced block per file
 *
 * An article has no fields after its front matter: the rest of the file is its
 * text, kept as written, ## headings included.
 *
 * A plan is the same, with `target:` and `stage:` in its front matter, and its
 * tasks under ## Tasks, one per item:
 *
 *   - [ ] #4 @mara +boarding-app Create the TOTP key in the vault
 *     Details, indented: what to run, what "done" means.
 *   - [x] #2 2026-11-15 @agent Write the hook
 *
 * The number, the day it was ticked, who (@agent or a handle) and the project
 * (+slug) are optional, in that order; a task without a number gets the next.
 *
 * A project datasheet names its suite with `part_of:` and the projects it is
 * built on under ## Uses, a table: Project | What for.
 *
 * A translation is a file of its own beside the original, slug.fr.md, with
 * `lang: fr` and the original's slug in its front matter. It holds the words
 * only: the title, the summary, an article's text, a datasheet's key facts,
 * code map notes, glossary and sections, under headings in its language
 * (## Faits clés, ## Plan du code, ## Glossaire).
 */

export interface ParsedEntry {
	/** As the front matter states it. */
	kind: Kind | null;
	/** The stated kind, or the one the sections point to. */
	inferredKind: Kind;
	slug: string | null;
	space: string | null;
	/** A translation's language, from `lang:` in the front matter. */
	lang: TranslationLang | null;
	revision: number | null;
	message: string | null;
	content: Record<string, unknown> & { title: string; summary: string };
	warnings: string[];
}

const SECTION_ALIASES: Record<string, string> = {
	'applies to': 'environment',
	'operating conditions': 'environment',
	environment: 'environment',
	scope: 'environment',
	'when to use': 'trigger',
	'when to use it': 'trigger',
	trigger: 'trigger',
	steps: 'steps',
	procedure: 'steps',
	instructions: 'steps',
	verify: 'verify',
	verification: 'verify',
	rules: 'rules',
	examples: 'examples',
	pitfalls: 'pitfalls',
	notes: 'notes',
	'rationale and exceptions': 'notes',
	rationale: 'notes',
	'key facts': 'facts',
	facts: 'facts',
	stack: 'environment',
	'code map': 'codeMap',
	glossary: 'glossary',
	uses: 'uses'
};

/** A French translation's datasheet headings. */
const SECTION_ALIASES_FR: Record<string, string> = {
	'faits clés': 'facts',
	'faits cles': 'facts',
	'stack technique': 'environment',
	'plan du code': 'codeMap',
	glossaire: 'glossary'
};

/** Headings that are fields of a datasheet; any other heading starts a section. */
const DATASHEET_FIELDS = new Set(['environment', 'facts', 'codeMap', 'glossary', 'uses']);
const ABOUT_SET = new Set(['project', 'feature', 'domain']);
const STAGE_SET = new Set(['planned', 'active', 'done', 'dropped']);
const norm = (heading: string) => heading.toLowerCase().replace(/[`*]/g, '').trim();

const unquote = (s: string) => {
	const t = s.trim();
	if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
		try {
			return t.startsWith('"') ? JSON.parse(t) : t.slice(1, -1);
		} catch {
			return t.slice(1, -1);
		}
	}
	return t;
};

const KINDS = new Set(['article', 'recipe', 'standard', 'skill', 'datasheet', 'plan']);
const TEXT_FIELDS = new Set<keyof EntryContent>([
	'trigger',
	'steps',
	'verify',
	'examples',
	'notes'
]);

/** A fence opener: ``` or ~~~ (or longer), and the marker that closes it. */
const fenceOf = (line: string) => /^ {0,3}(`{3,}|~{3,})/.exec(line)?.[1] ?? null;
const closes = (line: string, marker: string) =>
	new RegExp(`^ {0,3}${marker[0] === '`' ? '`' : '~'}{${marker.length},}\\s*$`).test(line);

interface Section {
	name: string;
	raw: string;
	lines: string[];
}

/** Splits on "## " headings that are not inside a code fence. */
function sections(body: string) {
	const out: Section[] = [];
	const pre: string[] = [];
	let current: Section | null = null;
	let fence: string | null = null;
	for (const line of body.split('\n')) {
		if (fence) {
			if (closes(line, fence)) fence = null;
		} else {
			const f = fenceOf(line);
			if (f) fence = f;
			else {
				const m = /^##\s+(.+?)\s*#*\s*$/.exec(line);
				if (m && !line.startsWith('###')) {
					current = { name: m[1], raw: line, lines: [] };
					out.push(current);
					continue;
				}
			}
		}
		(current ? current.lines : pre).push(line);
	}
	return { pre: pre.join('\n'), sections: out };
}

const trimBlock = (lines: string[]) =>
	lines
		.join('\n')
		.replace(/^\s*\n/, '')
		.trimEnd();

/** The cells of a table row; an escaped pipe stays in its cell. */
const splitRow = (line: string) =>
	line
		.replace(/^\|/, '')
		.replace(/(?<!\\)\|$/, '')
		.split(/(?<!\\)\|/)
		.map((c) => c.trim().replace(/\\\|/g, '|'));

/** Bullet points; a line that is not one continues the point above it. */
function parseList(text: string): string[] {
	const items: string[] = [];
	for (const raw of text.split('\n')) {
		const m = /^(?:[-*+]|\d+[.)])\s+(.*)$/.exec(raw.trim());
		if (m && !/^\s{2,}/.test(raw)) items.push(m[1].trim());
		else if (raw.trim() && items.length) items[items.length - 1] += ' ' + raw.trim();
		else if (raw.trim()) items.push(raw.trim());
	}
	return items;
}

/** Two-column tables (code map, glossary), or "- a: b" lists. */
function parsePairs(text: string, header: RegExp): [string, string][] {
	const out: [string, string][] = [];
	for (const raw of text.split('\n')) {
		const line = raw.trim();
		if (!line || /^\|?\s*:?-{3,}/.test(line)) continue;
		if (line.startsWith('|')) {
			const cells = splitRow(line);
			if (header.test(cells[0] ?? '')) continue;
			out.push([unwrap(cells[0] ?? ''), cells[1] ?? '']);
			continue;
		}
		const m = /^(?:[-*+]\s+)?(\*\*[^*]+\*\*|`[^`]+`|[^:—–]+?)\s*(?::|—|–|\s-)\s+(.*)$/.exec(line);
		if (m) out.push([unwrap(m[1]), m[2].trim()]);
		else out.push([unwrap(line.replace(/^[-*+]\s+/, '')), '']);
	}
	return out;
}

const unwrap = (s: string) =>
	s
		.trim()
		.replace(/^\*\*(.*)\*\*$/, '$1')
		.replace(/^`(.*)`$/, '$1')
		.trim();

function parseTable(text: string, warnings: string[]): EnvRow[] {
	const rows: EnvRow[] = [];
	for (const raw of text.split('\n')) {
		const line = raw.trim();
		if (!line || /^\|?\s*:?-{3,}/.test(line)) continue;
		if (!line.includes('|')) {
			warnings.push(
				`Applies to: a line that is not a table row was ignored: “${line.slice(0, 60)}”`
			);
			continue;
		}
		const cells = splitRow(line);
		if (/^component$/i.test(cells[0]) && /^version$/i.test(cells[1] ?? '')) continue;
		const [component = '', version = '', note = ''] = cells;
		if (!component && !version) continue;
		rows.push(note ? { component, version, note } : { component, version });
	}
	return rows;
}

const RULE_LINE =
	/^\s*(?:[-*+]\s+|\d+[.)]\s+)?(?:\*\*)?(MUST|SHOULD|MAY)(?:\*\*)?\s*:?(?:\*\*)?\s+(.*)$/;

function parseRules(text: string, warnings: string[]): Rule[] {
	const rules: Rule[] = [];
	let gap = '';
	for (const raw of text.split('\n')) {
		const m = RULE_LINE.exec(raw);
		if (m) {
			rules.push({ level: m[1].toLowerCase() as RuleLevel, text: m[2].trim() });
			gap = '';
		} else if (!raw.trim()) {
			if (rules.length) gap += '\n';
		} else if (rules.length && /^\s/.test(raw)) {
			// An indented line continues the rule above it.
			rules[rules.length - 1].text += '\n' + gap + raw.replace(/^ {2}|^\t/, '');
			gap = '';
		} else {
			warnings.push(
				`Rules: a line without MUST, SHOULD or MAY was ignored: “${raw.trim().slice(0, 60)}”`
			);
		}
	}
	return rules;
}

function parsePitfalls(text: string, warnings: string[]): Pitfall[] {
	const out: Pitfall[] = [];
	let p: Pitfall | null = null;
	let into: 'cause' | 'fix' | null = null;
	let fence: string | null = null;
	for (const line of text.split('\n')) {
		if (!fence) {
			const h = /^###\s+(.+?)\s*$/.exec(line);
			if (h) {
				p = { symptom: h[1], cause: '', fix: '' };
				out.push(p);
				into = null;
				continue;
			}
			const c = /^\s*\**(Cause)\**\s*:\s*\**\s*(.*)$/i.exec(line);
			const f = /^\s*\**(Fix)\**\s*:\s*\**\s*(.*)$/i.exec(line);
			if (p && c) {
				p.cause = c[2];
				into = 'cause';
				continue;
			}
			if (p && f) {
				p.fix = f[2];
				into = 'fix';
				continue;
			}
		}
		if (fence) {
			if (closes(line, fence)) fence = null;
		} else if (fenceOf(line)) fence = fenceOf(line);
		if (p && into) p[into] += (p[into] ? '\n' : '') + line;
		else if (line.trim())
			warnings.push(
				`Pitfalls: text outside a “### symptom” block was ignored: “${line.trim().slice(0, 60)}”`
			);
	}
	return out.map((x) => ({ symptom: x.symptom.trim(), cause: x.cause.trim(), fix: x.fix.trim() }));
}

/** The content of the first fenced block in a section. */
function fencedContent(lines: string[]) {
	const start = lines.findIndex((l) => fenceOf(l));
	if (start < 0) return null;
	const marker = fenceOf(lines[start])!;
	const end = lines.findIndex((l, i) => i > start && closes(l, marker));
	return lines.slice(start + 1, end < 0 ? undefined : end).join('\n') + '\n';
}

function inferKind(c: ParsedEntry['content']): Kind {
	if ((c.rules as Rule[]).length) return 'standard';
	if (c.trigger || (c.files as SkillFile[]).length) return 'skill';
	return 'recipe';
}

/** Sections the kind has no field for: dropped on import, so say so. */
export function unusedSections(kind: Kind, c: ParsedEntry['content']) {
	const used = new Set<string>(KIND_FIELDS[kind]);
	return (
		[
			'environment',
			'trigger',
			'steps',
			'verify',
			'pitfalls',
			'rules',
			'examples',
			'files',
			'facts',
			'codeMap',
			'glossary',
			'sections'
		] as const
	)
		.filter((k) => !used.has(k))
		.filter((k) => (Array.isArray(c[k]) ? (c[k] as unknown[]).length : c[k]))
		.map((k) => FIELD_LABELS[k]);
}

const TASK_LINE = /^[-*+]\s+\[([ xX])\]\s*(.*)$/;
const TASK_TOKEN = /^(#\d+|\d{4}-\d{2}-\d{2}|@[A-Za-z0-9-]+|\+[a-z0-9]+(?:-[a-z0-9]+)*)(?:\s+|$)/;

/** One task's first line: its number, day, who and project, then its text. */
function taskHead(rest: string): Omit<Task, 'details'> {
	const t: Omit<Task, 'details'> = {
		id: 0,
		text: '',
		done: false,
		doneOn: null,
		who: '',
		project: null
	};
	let m: RegExpExecArray | null;
	while ((m = TASK_TOKEN.exec(rest))) {
		const tok = m[1];
		if (tok.startsWith('#') && !t.id) t.id = Number(tok.slice(1));
		else if (/^\d/.test(tok) && !t.doneOn) t.doneOn = tok;
		else if (tok.startsWith('@') && !t.who) t.who = tok.slice(1).toLowerCase();
		else if (tok.startsWith('+') && !t.project) t.project = tok.slice(1);
		else break;
		rest = rest.slice(m[0].length);
	}
	t.text = rest.trim();
	return t;
}

/** The items of a ## Tasks section; indented lines under one are its details. */
export function parseTasks(text: string, warnings: string[] = []): Task[] {
	const out: Task[] = [];
	let details: string[] | null = null;
	const close = () => {
		if (details && out.length) out[out.length - 1].details = trimBlock(details);
		details = null;
	};
	for (const line of text.split('\n')) {
		const m = TASK_LINE.exec(line);
		if (m) {
			close();
			out.push({ ...taskHead(m[2]), done: m[1] !== ' ', details: '' });
			details = [];
		} else if (details && (/^(\s{2,}|\t)/.test(line) || !line.trim())) {
			details.push(line.replace(/^ {1,4}|^\t/, ''));
		} else if (line.trim()) {
			close();
			warnings.push(`Tasks: a line that is not a task was ignored: “${line.trim().slice(0, 60)}”`);
		}
	}
	close();
	for (const t of out) if (!t.done) t.doneOn = null;
	return out;
}

/** The ## Tasks section of a plan's file, and the rest of it as its text. */
function splitPlan(body: string) {
	const text: string[] = [];
	const tasks: string[] = [];
	let into: string[] = text;
	let fence: string | null = null;
	let found = false;
	for (const line of body.split('\n')) {
		if (fence) {
			if (closes(line, fence)) fence = null;
		} else if (fenceOf(line)) fence = fenceOf(line);
		else if (/^##\s/.test(line) && !line.startsWith('###')) {
			const isTasks = /^##\s+tasks\s*#*\s*$/i.test(line) && !found;
			if (isTasks) {
				found = true;
				into = tasks;
				continue;
			}
			into = text;
		}
		into.push(line);
	}
	return {
		text: text
			.join('\n')
			.replace(/^\s*\n/, '')
			.trimEnd(),
		tasks: tasks.join('\n')
	};
}

function frontMatter(src: string) {
	const { head, body } = splitFrontMatter(src);
	const meta: Record<string, string> = {};
	if (head === null) return { meta, body };
	let last = '';
	for (const line of head.split('\n')) {
		const item = /^\s*-\s+(.*)$/.exec(line);
		if (item && last) {
			// A YAML block list ("tags:" then "  - one") reads as "one, two".
			meta[last] = [meta[last], unquote(item[1])].filter(Boolean).join(', ');
			continue;
		}
		const kv = /^([A-Za-z_][\w-]*)\s*:\s*(.*)$/.exec(line);
		if (!kv) continue;
		last = kv[1]
			.replace(/([a-z])([A-Z])/g, '$1_$2')
			.replace(/-/g, '_')
			.toLowerCase();
		// As in YAML, " #" starts a comment in an unquoted value.
		meta[last] = unquote(/^["']/.test(kv[2]) ? kv[2] : kv[2].replace(/\s+#.*$/, ''));
	}
	return { meta, body };
}

/**
 * Reads one file. `kind` is the kind to read it as when its front matter
 * does not say: a translation's is its original's.
 */
export function parseMemoriaMarkdown(src: string, opts: { kind?: Kind } = {}): ParsedEntry {
	const warnings: string[] = [];
	const { meta, body } = frontMatter(src.replace(/\r\n?/g, '\n'));
	const lang = meta.lang?.trim().toLowerCase() || null;
	if (lang && !isTranslationLang(lang) && lang !== 'en')
		warnings.push(`lang “${meta.lang}” is not a language entries are translated into (fr).`);
	const aliases = lang === 'fr' ? { ...SECTION_ALIASES, ...SECTION_ALIASES_FR } : SECTION_ALIASES;
	// An article's text is free: its headings are its own, not fields. A plan's
	// too, but for its tasks.
	const article = (meta.kind?.trim().toLowerCase() || opts.kind) === 'article';
	const plan = (meta.kind?.trim().toLowerCase() || opts.kind) === 'plan';
	const planParts = plan ? splitPlan(body) : null;
	const { pre, sections: secs } = article || plan ? { pre: '', sections: [] } : sections(body);

	// Without front matter: "# Title", then the first paragraph as the summary.
	let title = meta.title ?? '';
	let summary = meta.summary ?? '';
	const preLines = pre.split('\n');
	const h1 = preLines.findIndex((l) => /^#\s+\S/.test(l));
	if (!title && h1 >= 0) title = preLines[h1].replace(/^#\s+/, '').trim();
	if (!summary) {
		const rest = preLines
			.slice(h1 + 1)
			.join('\n')
			.trim();
		summary =
			rest
				.split(/\n\s*\n/)[0]
				?.replace(/\s+/g, ' ')
				.trim() ?? '';
	}

	const content: ParsedEntry['content'] = {
		title,
		summary,
		tags: (meta.tags ?? '')
			.replace(/^\[|\]$/g, '')
			.split(/[,\s]+/)
			.map((t) => unquote(t))
			.filter(Boolean),
		verifiedOn: meta.verified_on || null,
		environment: [],
		trigger: '',
		steps: '',
		verify: '',
		pitfalls: [],
		rules: [],
		examples: '',
		files: [] as SkillFile[],
		notes: '',
		project:
			meta.project
				?.trim()
				.toLowerCase()
				.replace(/^\[\[|\]\]$/g, '') || null,
		about: null as string | null,
		facts: [] as string[],
		codeMap: [] as { path: string; note: string }[],
		glossary: [] as { term: string; definition: string }[],
		sections: [] as { title: string; body: string }[],
		body: article ? body.replace(/^\s*\n/, '').trimEnd() : (planParts?.text ?? ''),
		translations: {},
		partOf:
			meta.part_of
				?.trim()
				.toLowerCase()
				.replace(/^\[\[|\]\]$/g, '') || null,
		uses: [] as { project: string; note: string }[],
		target: meta.target?.trim() ?? '',
		stage: null as Stage | null,
		tasks: planParts ? parseTasks(planParts.tasks, warnings) : []
	};
	const stage = meta.stage?.trim().toLowerCase();
	if (stage && STAGE_SET.has(stage)) content.stage = stage as Stage;
	else if (stage) warnings.push(`stage “${meta.stage}” is not active, planned, done or dropped.`);
	else if (plan) content.stage = 'active';
	const about = meta.about?.trim().toLowerCase();
	if (about && ABOUT_SET.has(about)) content.about = about;
	else if (about) warnings.push(`about “${meta.about}” is not project, feature or domain.`);

	// A datasheet's other headings are its sections, in order.
	const stated = meta.kind?.trim().toLowerCase() || opts.kind;
	const datasheet =
		stated === 'datasheet' ||
		(!stated &&
			(!!content.about ||
				secs.some((x) => ['facts', 'codeMap', 'glossary'].includes(aliases[norm(x.name)]))));

	// Free-text fields collect their lines; a heading Memoria does not know
	// continues the text above it, so sub-headings inside a procedure survive.
	const text: Partial<Record<string, string[]>> = {};
	const extra: string[] = [];
	let open: string | null = null;
	for (const s of secs) {
		const file = /^file\s*:\s*(.+)$/i.exec(s.name);
		const named = aliases[norm(s.name)];
		// "Uses" is a field of datasheets only; elsewhere it is a heading like any other.
		const key = named === 'uses' && !datasheet ? undefined : named;
		if (key === 'facts') {
			content.facts = parseList(trimBlock(s.lines));
			continue;
		}
		if (key === 'codeMap') {
			content.codeMap = parsePairs(trimBlock(s.lines), /^(path|chemin)$/i).map(([path, note]) => ({
				path,
				note
			}));
			continue;
		}
		if (key === 'uses' && datasheet) {
			content.uses = parsePairs(trimBlock(s.lines), /^(project|projet)$/i).map(
				([project, note]) => ({
					project: project.toLowerCase().replace(/^\[\[|\]\]$/g, ''),
					note
				})
			);
			continue;
		}
		if (key === 'glossary') {
			content.glossary = parsePairs(trimBlock(s.lines), /^(term|terme)$/i).map(
				([term, definition]) => ({
					term,
					definition
				})
			);
			continue;
		}
		if (datasheet && !DATASHEET_FIELDS.has(key ?? '')) {
			(content.sections as { title: string; body: string }[]).push({
				title: s.name.trim(),
				body: trimBlock(s.lines)
			});
			continue;
		}
		open = key && TEXT_FIELDS.has(key as keyof EntryContent) ? key : file || key ? null : open;
		if (file) {
			const body = fencedContent(s.lines);
			if (body === null) warnings.push(`File ${file[1]}: no fenced block found under its heading.`);
			else
				(content.files as SkillFile[]).push({
					path: file[1].replace(/`/g, '').trim(),
					content: body
				});
		} else if (key === 'environment')
			content.environment = parseTable(trimBlock(s.lines), warnings);
		else if (key === 'rules') content.rules = parseRules(trimBlock(s.lines), warnings);
		else if (key === 'pitfalls') content.pitfalls = parsePitfalls(trimBlock(s.lines), warnings);
		else if (key) text[key] = [...s.lines];
		else if (open) text[open]!.push(s.raw, ...s.lines);
		else {
			// Nothing is lost: a stray section becomes part of the notes.
			extra.push(`### ${s.name}\n\n${trimBlock(s.lines)}`);
			warnings.push(`“${s.name}” is not a Memoria section: it was added to the notes.`);
		}
	}
	for (const [key, lines] of Object.entries(text)) content[key] = trimBlock(lines!);
	if (extra.length)
		content.notes = [content.notes as string, ...extra].filter(Boolean).join('\n\n');

	const kind =
		meta.kind && KINDS.has(meta.kind.toLowerCase())
			? (meta.kind.toLowerCase() as Kind)
			: (opts.kind ?? null);
	if (meta.kind && !kind)
		warnings.push(
			`kind “${meta.kind}” is not article, recipe, standard, skill, datasheet or plan.`
		);
	const revision = meta.revision ? Number(String(meta.revision).replace(/^r/i, '')) : null;

	return {
		kind,
		inferredKind: kind ?? (datasheet ? 'datasheet' : inferKind(content)),
		slug: meta.slug?.trim().toLowerCase() || null,
		space: meta.space?.trim().toLowerCase() || null,
		lang: isTranslationLang(lang) ? lang : null,
		revision: revision && Number.isInteger(revision) ? revision : null,
		message: meta.message?.trim() || null,
		content,
		warnings
	};
}

const needsQuotes = (s: string) => s === '' || /^[\s"'[{\-*&!|>%@`#]|:\s|\s#|:$|\s$/.test(s);
const value = (s: string) => (needsQuotes(s) ? JSON.stringify(s) : s);

/** A fence longer than any run of backticks inside the content. */
function fenceFor(content: string) {
	const longest = Math.max(2, ...[...content.matchAll(/`+/g)].map((m) => m[0].length));
	return '`'.repeat(longest + 1);
}

const cell = (s: string) => s.replace(/\|/g, '\\|');

export function serializeMemoriaMarkdown(
	kind: Kind,
	c: EntryContent,
	meta: { slug: string; space: string; revision?: number }
) {
	const out: string[] = ['---', `kind: ${kind}`];
	if (kind === 'datasheet' && c.about) out.push(`about: ${c.about}`);
	out.push(`slug: ${meta.slug}`, `space: ${meta.space}`);
	if (c.project) out.push(`project: ${c.project}`);
	if (kind === 'datasheet' && c.partOf) out.push(`part_of: ${c.partOf}`);
	out.push(
		`title: ${value(c.title)}`,
		`summary: ${value(c.summary)}`,
		`tags: [${c.tags.join(', ')}]`
	);
	if (kind === 'plan') {
		if (c.target) out.push(`target: ${value(c.target)}`);
		out.push(`stage: ${c.stage ?? 'active'}`);
	}
	if (c.verifiedOn) out.push(`verified_on: ${c.verifiedOn}`);
	if (meta.revision) out.push(`revision: ${meta.revision}`);
	out.push('---', '');
	// Kept as written: blank lines inside its code blocks are part of the text.
	if (kind === 'article') return out.join('\n') + '\n' + c.body.trimEnd() + '\n';
	if (kind === 'plan') {
		const tasks = c.tasks.length ? ['## Tasks', '', ...c.tasks.map(taskMarkdown)] : [];
		return (
			[out.join('\n'), c.body.trimEnd(), tasks.join('\n')].filter(Boolean).join('\n\n').trimEnd() +
			'\n'
		);
	}

	const heading = (key: keyof EntryContent) => `## ${fieldLabel(kind, key)}`;
	for (const key of KIND_FIELDS[kind]) {
		if (key === 'environment' && c.environment.length) {
			const notes = c.environment.some((r) => r.note);
			out.push(heading(key), '');
			out.push(notes ? '| Component | Version | Notes |' : '| Component | Version |');
			out.push(notes ? '| --- | --- | --- |' : '| --- | --- |');
			for (const r of c.environment) {
				const cells = [r.component, r.version, ...(notes ? [r.note ?? ''] : [])].map(cell);
				out.push(`| ${cells.join(' | ')} |`);
			}
			out.push('');
		} else if (key === 'rules' && c.rules.length) {
			out.push(heading(key), '');
			for (const r of c.rules)
				out.push(
					`- ${r.level.toUpperCase()}: ${r.text.replace(/\n/g, '\n  ').replace(/\n {2}$/gm, '\n')}`
				);
			out.push('');
		} else if (key === 'uses' && c.uses.length) {
			out.push(heading(key), '', '| Project | What for |', '| --- | --- |');
			for (const x of c.uses) out.push(`| ${cell(x.project)} | ${cell(x.note)} |`);
			out.push('');
		} else if (key === 'facts' && c.facts.length) {
			out.push(heading(key), '', ...c.facts.map((f) => `- ${f}`), '');
		} else if (key === 'codeMap' && c.codeMap.length) {
			out.push(heading(key), '', '| Path | What it holds |', '| --- | --- |');
			for (const x of c.codeMap) out.push(`| \`${cell(x.path)}\` | ${cell(x.note)} |`);
			out.push('');
		} else if (key === 'glossary' && c.glossary.length) {
			out.push(heading(key), '', '| Term | Meaning |', '| --- | --- |');
			for (const t of c.glossary) out.push(`| ${cell(t.term)} | ${cell(t.definition)} |`);
			out.push('');
		} else if (key === 'sections') {
			for (const x of c.sections) out.push(`## ${x.title}`, '', x.body, '');
		} else if (key === 'pitfalls' && c.pitfalls.length) {
			out.push(heading(key), '');
			for (const p of c.pitfalls)
				out.push(`### ${p.symptom}`, '', `Cause: ${p.cause}`, '', `Fix: ${p.fix}`, '');
		} else if (key === 'files') {
			for (const f of c.files) {
				const fence = fenceFor(f.content);
				const lang = /\.([a-z0-9]+)$/i.exec(f.path)?.[1] ?? '';
				out.push(
					`## File: ${f.path}`,
					'',
					`${fence}${lang}`,
					f.content.replace(/\n$/, ''),
					fence,
					''
				);
			}
		} else if (TEXT_FIELDS.has(key) && c[key]) {
			out.push(heading(key), '', c[key] as string, '');
		}
	}
	return (
		out
			.join('\n')
			.replace(/\n{3,}/g, '\n\n')
			.trimEnd() + '\n'
	);
}

/** One task as a list item; its details indented under it. */
export function taskMarkdown(t: Task) {
	const head = [
		`- [${t.done ? 'x' : ' '}]`,
		t.id ? `#${t.id}` : null,
		t.done && t.doneOn ? t.doneOn : null,
		t.who ? `@${t.who}` : null,
		t.project ? `+${t.project}` : null,
		t.text
	]
		.filter(Boolean)
		.join(' ');
	return t.details ? `${head}\n${t.details.replace(/^(?=.)/gm, '  ')}` : head;
}

/** A translation's words, as parseContent takes them under `translations`. */
export function translationInput(p: ParsedEntry) {
	const c = p.content as unknown as EntryContent;
	return {
		title: c.title,
		summary: c.summary,
		body: c.body,
		facts: c.facts,
		codeMap: c.codeMap,
		glossary: c.glossary,
		sections: c.sections
	};
}

/**
 * A translation as its own file, slug.fr.md: the front matter names the
 * original and the language; only what is translated follows.
 */
export function serializeTranslation(
	kind: Kind,
	t: Translation,
	meta: { slug: string; lang: TranslationLang; revision?: number }
) {
	const words = SHEET_WORDS[meta.lang];
	const out: string[] = [
		'---',
		`kind: ${kind}`,
		`lang: ${meta.lang}`,
		`slug: ${meta.slug}`,
		`title: ${value(t.title)}`,
		`summary: ${value(t.summary)}`
	];
	if (meta.revision) out.push(`revision: ${meta.revision}`);
	out.push('---', '');
	if (kind === 'article')
		return t.body.trim() ? out.join('\n') + '\n' + t.body.trimEnd() + '\n' : out.join('\n');
	if (t.facts.length) out.push(`## ${words.facts}`, '', ...t.facts.map((f) => `- ${f}`), '');
	if (t.codeMap.length) {
		out.push(`## ${words.codeMap}`, '', `| ${words.path} | ${words.holds} |`, '| --- | --- |');
		for (const x of t.codeMap) out.push(`| \`${cell(x.path)}\` | ${cell(x.note)} |`);
		out.push('');
	}
	if (t.glossary.length) {
		out.push(`## ${words.glossary}`, '', `| ${words.term} | ${words.meaning} |`, '| --- | --- |');
		for (const x of t.glossary) out.push(`| ${cell(x.term)} | ${cell(x.definition)} |`);
		out.push('');
	}
	for (const x of t.sections) out.push(`## ${x.title}`, '', x.body, '');
	return (
		out
			.join('\n')
			.replace(/\n{3,}/g, '\n\n')
			.trimEnd() + '\n'
	);
}
