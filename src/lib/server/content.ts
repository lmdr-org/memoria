import { createHash } from 'node:crypto';
import * as v from 'valibot';
import { encode } from 'gpt-tokenizer';
import {
	ABOUTS,
	SLUG_PATTERN,
	STAGES,
	TRANSLATION_LANGS,
	sectionId,
	shortHash,
	translatable,
	translationText,
	type EntryContent,
	type EnvRow,
	type Kind,
	type Pitfall,
	type Rule,
	type Task,
	type Translation,
	type Translations
} from '#lib/entry.ts';

// Text arrives from forms (CRLF, stray spaces) and from agents (anything).
const clean = (s: string) => s.replace(/\r\n?/g, '\n').trim();
const line = (s: string) => clean(s).replace(/\s+/g, ' ');

const textOf = (min: number, max: number, label: string) =>
	v.pipe(
		v.string(),
		v.transform(clean),
		v.minLength(min, `${label} needs at least ${min} characters.`),
		v.maxLength(max, `${label} is limited to ${max} characters.`)
	);

const oneLineOf = (min: number, max: number, label: string) =>
	v.pipe(
		v.string(),
		v.transform(line),
		v.minLength(min, `${label} needs at least ${min} characters.`),
		v.maxLength(max, `${label} is limited to ${max} characters.`)
	);

const FILE_PATH = /^(?!\.)[A-Za-z0-9_-][A-Za-z0-9._-]*(\/(?!\.)[A-Za-z0-9_-][A-Za-z0-9._-]*)*$/;

/** Headings the Markdown format reserves for fields, so a section cannot take them. */
export const RESERVED_SECTIONS = new Set([
	'key facts',
	'stack',
	'code map',
	'glossary',
	'applies to',
	'operating conditions',
	'scope',
	'environment'
]);

/** "## " outside code: in the file, it would start a new section. */
function hasSecondLevelHeading(text: string) {
	let fence: string | null = null;
	for (const line of text.split('\n')) {
		const f = /^ {0,3}(`{3,}|~{3,})/.exec(line)?.[1];
		if (fence) {
			if (f && f[0] === fence[0] && f.length >= fence.length && /^\s*[`~]+\s*$/.test(line))
				fence = null;
		} else if (f) fence = f;
		else if (/^##\s/.test(line)) return true;
	}
	return false;
}

/**
 * The schema of each kind. A translation gets a quarter more room than its
 * original: the same text runs longer in French than in English.
 */
function makeSchemas(room: number) {
	const text = (min: number, max: number, label: string) =>
		textOf(min, Math.round(max * room), label);
	const oneLine = (min: number, max: number, label: string) =>
		oneLineOf(min, Math.round(max * room), label);
	const EnvRowSchema = v.object({
		component: oneLine(1, 60, 'A component name'),
		version: oneLine(1, 60, 'A version'),
		note: v.optional(oneLine(0, 120, 'A note'))
	});

	const PitfallSchema = v.object({
		symptom: oneLine(3, 240, 'A symptom'),
		cause: oneLine(3, 400, 'A cause'),
		fix: text(3, 800, 'A fix')
	});

	const RuleSchema = v.object({
		level: v.picklist(['must', 'should', 'may'], 'A rule is MUST, SHOULD or MAY.'),
		text: text(5, 600, 'A rule')
	});

	const FileSchema = v.object({
		path: v.pipe(
			v.string(),
			v.transform((s) => s.trim()),
			v.regex(FILE_PATH, 'A file path is relative, like templates/ci.yml, without dot folders.'),
			v.maxLength(120, 'A file path is limited to 120 characters.'),
			v.check((p) => p.toLowerCase() !== 'skill.md', 'SKILL.md is generated from the entry.')
		),
		content: v.pipe(
			v.string(),
			v.transform((s) => s.replace(/\r\n?/g, '\n')),
			v.minLength(1, 'A file needs content.'),
			v.maxLength(100_000, 'A file is limited to 100,000 characters.')
		)
	});

	const TagSchema = v.pipe(
		v.string(),
		v.transform((s) => line(s).toLowerCase()),
		v.regex(
			/^[a-z0-9][a-z0-9.+-]{0,23}$/,
			'Tags are lowercase words: letters, digits, dot, plus, dash.'
		)
	);

	const SectionSchema = v.object({
		title: v.pipe(
			oneLine(2, 80, 'A section title'),
			v.check(
				(t) => !RESERVED_SECTIONS.has(t.toLowerCase()),
				'That section title is a field’s name.'
			)
		),
		body: v.pipe(
			text(1, 20000, 'A section'),
			v.check(
				(b) => !hasSecondLevelHeading(b),
				'Inside a section, use ### headings: ## starts a new section.'
			)
		)
	});

	const slugOf = (label: string) =>
		v.pipe(
			v.string(),
			v.transform((s: string) =>
				s
					.trim()
					.toLowerCase()
					.replace(/^\[\[|\]\]$/g, '')
			),
			v.check((s: string) => !s || SLUG_PATTERN.test(s), `${label} is a slug, like my-project.`)
		);

	const TaskSchema = v.object({
		id: v.optional(v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(99999)), 0),
		text: oneLine(3, 300, 'A task'),
		done: v.optional(v.boolean(), false),
		doneOn: v.nullish(
			v.pipe(v.string(), v.isoDate('A task is done on a date (YYYY-MM-DD).')),
			null
		),
		who: v.optional(
			v.pipe(
				v.string(),
				v.transform((s) => s.trim().toLowerCase().replace(/^@/, '')),
				v.regex(
					/^(?:[a-z0-9][a-z0-9-]{1,29})?$/,
					'Who does a task: “agent”, a person’s handle, or nobody yet.'
				)
			),
			''
		),
		project: v.nullish(slugOf('A task’s project'), null),
		details: v.optional(
			v.pipe(
				text(0, 10000, 'A task’s details'),
				v.check(
					(b) => !hasSecondLevelHeading(b),
					'Inside a task, use ### headings: ## starts a new section.'
				)
			),
			''
		)
	});

	const base = {
		title: oneLine(4, 100, 'The title'),
		summary: oneLine(20, 280, 'The summary'),
		notes: v.optional(text(0, 20000, 'The notes'), ''),
		tags: v.pipe(
			v.array(TagSchema),
			v.transform((tags) => [...new Set(tags)]),
			v.minLength(1, 'Add at least one tag.'),
			v.maxLength(8, 'Keep tags to 8.')
		),
		verifiedOn: v.nullish(
			v.pipe(v.string(), v.isoDate('Verified on must be a date (YYYY-MM-DD).')),
			null
		),
		// The project datasheet an entry belongs to.
		project: v.nullish(slugOf('The project'), null)
	};

	// Missing lists count as empty, so agents can leave out what does not apply.
	const list = <T extends v.GenericSchema>(schema: T) => v.optional(schema, []);

	const environment = (min: number) =>
		list(
			v.pipe(
				v.array(EnvRowSchema),
				v.minLength(min, 'Name at least one component and its version.'),
				v.maxLength(12, 'Keep this table to 12 rows.')
			)
		);

	const pitfalls = list(v.pipe(v.array(PitfallSchema), v.maxLength(20, 'Keep pitfalls to 20.')));

	return {
		article: v.object({
			...base,
			body: text(20, 100_000, 'The text')
		}),
		recipe: v.object({
			...base,
			environment: environment(1),
			steps: text(10, 20000, 'The procedure'),
			verify: v.optional(text(0, 5000, 'The verification'), ''),
			pitfalls
		}),
		standard: v.object({
			...base,
			environment: environment(0),
			rules: list(
				v.pipe(
					v.array(RuleSchema),
					v.minLength(1, 'A standard needs at least one rule.'),
					v.maxLength(40, 'Keep rules to 40.')
				)
			),
			examples: v.optional(text(0, 20000, 'The examples'), '')
		}),
		datasheet: v.object({
			...base,
			about: v.picklist(ABOUTS, 'Say what it describes: a project, a feature or a domain.'),
			environment: environment(0),
			facts: v.pipe(
				v.array(oneLine(3, 300, 'A key fact')),
				v.minLength(1, 'Give at least one key fact: agents read them first.'),
				v.maxLength(15, 'Keep key facts to 15.')
			),
			codeMap: list(
				v.pipe(
					v.array(
						v.object({
							path: v.pipe(
								oneLine(1, 200, 'A path'),
								v.transform((s) => s.replace(/^`|`$/g, ''))
							),
							note: v.optional(oneLine(0, 200, 'A note'), '')
						})
					),
					v.maxLength(40, 'Keep the code map to 40 paths.')
				)
			),
			glossary: list(
				v.pipe(
					v.array(
						v.object({
							term: oneLine(1, 60, 'A term'),
							definition: oneLine(3, 400, 'A definition')
						})
					),
					v.maxLength(80, 'Keep the glossary to 80 terms.')
				)
			),
			sections: list(
				v.pipe(
					v.array(SectionSchema),
					v.maxLength(24, 'Keep a datasheet to 24 sections.'),
					v.check(
						(ss) => new Set(ss.map((x) => sectionId(x.title))).size === ss.length,
						'Two sections have the same title.'
					)
				)
			),
			// The suite it belongs to, and the projects it is built on: the graph of projects.
			partOf: v.nullish(slugOf('Part of'), null),
			uses: list(
				v.pipe(
					v.array(
						v.object({
							project: v.pipe(
								slugOf('A project it uses'),
								v.minLength(1, 'Name the project it uses.')
							),
							note: v.optional(oneLine(0, 200, 'What it is used for'), '')
						})
					),
					v.maxLength(30, 'Keep the projects it uses to 30.'),
					v.check(
						(xs) => new Set(xs.map((x) => x.project)).size === xs.length,
						'A project is named twice.'
					)
				)
			)
		}),
		plan: v.object({
			...base,
			target: v.optional(oneLine(0, 40, 'The target'), ''),
			stage: v.picklist(STAGES, 'Say where the plan stands: active, planned, done or dropped.'),
			body: v.optional(text(0, 50_000, 'The text'), ''),
			tasks: list(
				v.pipe(
					v.array(TaskSchema),
					v.maxLength(200, 'Keep a plan to 200 tasks; split it in two.'),
					v.check(
						(ts) =>
							new Set(ts.filter((t) => t.id).map((t) => t.id)).size ===
							ts.filter((t) => t.id).length,
						'Two tasks have the same number.'
					)
				)
			)
		}),
		skill: v.object({
			...base,
			environment: environment(0),
			trigger: text(20, 1024, 'When to use it'),
			steps: text(10, 30000, 'The instructions'),
			verify: v.optional(text(0, 5000, 'The verification'), ''),
			files: list(
				v.pipe(
					v.array(FileSchema),
					v.maxLength(20, 'Keep a skill to 20 files.'),
					v.check(
						(fs) => new Set(fs.map((f) => f.path)).size === fs.length,
						'Two files have the same path.'
					),
					v.check(
						(fs) => fs.reduce((n, f) => n + f.content.length, 0) <= 300_000,
						'A skill’s files are limited to 300,000 characters in all.'
					)
				)
			),
			pitfalls
		})
	};
}

const SCHEMAS = makeSchemas(1);
const TRANSLATED = makeSchemas(1.25);

export const SlugSchema = v.pipe(
	v.string(),
	v.transform((s) => s.trim().toLowerCase()),
	v.minLength(3, 'The slug needs at least 3 characters.'),
	v.maxLength(64, 'The slug is limited to 64 characters.'),
	v.regex(SLUG_PATTERN, 'The slug is lowercase words joined by dashes.')
);

export const MessageSchema = oneLineOf(3, 200, 'The change summary');

export type ContentIssues = Record<string, string>;

const issuesOf = (issues: v.BaseIssue<unknown>[], prefix = '') => {
	const out: ContentIssues = {};
	for (const issue of issues) {
		const key = issue.path?.map((p) => p.key).join('.') ?? 'form';
		out[prefix + key] ??= issue.message;
	}
	return out;
};

export function parseContent(
	kind: Kind,
	input: Record<string, unknown>
): { ok: true; content: EntryContent } | { ok: false; issues: ContentIssues } {
	const result = v.safeParse(SCHEMAS[kind], input);
	if (!result.success) return { ok: false, issues: issuesOf(result.issues) };
	const content = contentFrom(result.output as Partial<EntryContent>);
	const translations = parseTranslations(kind, content, input.translations);
	if (!translations.ok) return translations;
	content.translations = translations.translations;
	return { ok: true, content };
}

/** Headings a translated datasheet's file gives its fields, which a section cannot take. */
const RESERVED_SECTIONS_FR = new Set([
	'faits clés',
	'stack technique',
	'plan du code',
	'glossaire'
]);

const strings = (x: unknown) => (Array.isArray(x) ? x.filter((s) => typeof s === 'string') : []);
const rows = (x: unknown) =>
	Array.isArray(x)
		? x.filter((r): r is Record<string, unknown> => !!r && typeof r === 'object')
		: [];
const str = (x: unknown) => (typeof x === 'string' ? x : '');

/**
 * Each translation is checked as its original would be, with its words in
 * place of the original's: the same limits apply in every language.
 */
function parseTranslations(
	kind: Kind,
	original: EntryContent,
	input: unknown
): { ok: true; translations: Translations } | { ok: false; issues: ContentIssues } {
	const out: Translations = {};
	if (!input || typeof input !== 'object') return { ok: true, translations: out };
	const given = input as Record<string, unknown>;
	const issues: ContentIssues = {};
	for (const lang of TRANSLATION_LANGS) {
		const t = given[lang];
		if (!t || typeof t !== 'object') continue;
		if (!translatable(kind)) {
			issues.translations = 'Only articles and datasheets are translated.';
			break;
		}
		const x = t as Record<string, unknown>;
		const facts = strings(x.facts);
		const glossary = rows(x.glossary).map((r) => ({
			term: str(r.term),
			definition: str(r.definition)
		}));
		const sections = rows(x.sections).map((r) => ({ title: str(r.title), body: str(r.body) }));
		const notes = new Map(
			rows(x.codeMap)
				.filter((r) => str(r.note).trim())
				.map((r) => [str(r.path).trim().replace(/^`|`$/g, ''), str(r.note)])
		);
		const result = v.safeParse(TRANSLATED[kind], {
			...original,
			title: str(x.title),
			summary: str(x.summary),
			body: str(x.body) || original.body,
			facts: facts.length ? facts : original.facts,
			codeMap: original.codeMap.map((r) => ({ path: r.path, note: notes.get(r.path) ?? r.note })),
			glossary: glossary.length ? glossary : original.glossary,
			sections: sections.length ? sections : original.sections
		});
		if (!result.success) {
			Object.assign(issues, issuesOf(result.issues, `${lang}.`));
			continue;
		}
		const c = contentFrom(result.output as Partial<EntryContent>);
		const reserved = sections.findIndex((s) =>
			RESERVED_SECTIONS_FR.has(s.title.trim().toLowerCase())
		);
		if (lang === 'fr' && reserved >= 0) {
			issues[`${lang}.sections.${reserved}`] = 'That section title is a field’s name.';
			continue;
		}
		out[lang] = {
			title: c.title,
			summary: c.summary,
			body: str(x.body) ? c.body : '',
			facts: facts.length ? c.facts : [],
			codeMap: c.codeMap.filter((r) => notes.has(r.path)),
			glossary: glossary.length ? c.glossary : [],
			sections: sections.length ? c.sections : [],
			source: /^[0-9a-f]{64}$/.test(str(x.source)) ? str(x.source) : ''
		};
	}
	return Object.keys(issues).length ? { ok: false, issues } : { ok: true, translations: out };
}

function contentFrom(c: Partial<EntryContent> & { environment?: EnvRow[] }): EntryContent {
	return {
		title: c.title!,
		summary: c.summary!,
		environment: (c.environment ?? []).map((r) =>
			r.note ? r : { component: r.component, version: r.version }
		),
		trigger: c.trigger ?? '',
		steps: c.steps ?? '',
		verify: c.verify ?? '',
		pitfalls: c.pitfalls ?? [],
		rules: c.rules ?? [],
		examples: c.examples ?? '',
		files: c.files ?? [],
		notes: c.notes ?? '',
		tags: c.tags!,
		verifiedOn: c.verifiedOn ?? null,
		project: c.project || null,
		about: c.about ?? null,
		facts: c.facts ?? [],
		codeMap: (c.codeMap ?? []).map((x) => ({ path: x.path, note: x.note ?? '' })),
		glossary: c.glossary ?? [],
		sections: c.sections ?? [],
		body: c.body ?? '',
		translations: {},
		partOf: c.partOf || null,
		uses: (c.uses ?? []).map((x) => ({ project: x.project, note: x.note ?? '' })),
		target: c.target ?? '',
		stage: c.stage ?? null,
		tasks: numberTasks(c.tasks ?? [])
	};
}

/**
 * Gives a number to each task that has none, after the highest in the plan,
 * and settles the day a task was ticked. Numbers are never reused while the
 * task that has one is still there.
 */
export function numberTasks(tasks: Partial<Task>[], today = new Date()): Task[] {
	let next = Math.max(0, ...tasks.map((t) => t.id ?? 0)) + 1;
	const day = today.toISOString().slice(0, 10);
	return tasks.map((t) => ({
		id: t.id || next++,
		text: t.text ?? '',
		done: !!t.done,
		doneOn: t.done ? (t.doneOn ?? day) : null,
		who: t.who ?? '',
		project: t.project || null,
		details: t.details ?? ''
	}));
}

/** The plan without who ticked what: two revisions that differ only in ticks look the same. */
const unticked = (c: EntryContent): EntryContent => ({
	...c,
	tasks: c.tasks.map((t) => ({ ...t, done: false, doneOn: null }))
});

/**
 * Whether `next` only ticks or unticks tasks of `prev`. Such a revision adds no
 * text an agent has not been served, so it needs no review.
 */
export function onlyTicks(kind: Kind, prev: EntryContent, next: EntryContent) {
	if (kind !== 'plan') return false;
	return hashContent(kind, unticked(prev)) === hashContent(kind, unticked(next));
}

export function slugify(title: string) {
	return title
		.toLowerCase()
		.normalize('NFKD')
		.replace(/[\u0300-\u036f]/g, '')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '')
		.split('-')
		.filter((w) => !['a', 'an', 'the', 'to', 'of', 'and', 'with', 'your', 'without'].includes(w))
		.slice(0, 7)
		.join('-')
		.slice(0, 64)
		.replace(/-+$/, '');
}

/** Stable hash of the content: identical content, identical hash. */
export function hashContent(kind: Kind, c: EntryContent) {
	const canonical = JSON.stringify([
		kind,
		c.title,
		c.summary,
		c.environment.map((r) => [r.component, r.version, r.note ?? '']),
		c.trigger,
		c.steps,
		c.verify,
		c.pitfalls.map((p) => [p.symptom, p.cause, p.fix]),
		c.rules.map((r) => [r.level, r.text]),
		c.examples,
		c.files.map((f) => [f.path, f.content]),
		c.notes,
		c.tags,
		c.verifiedOn,
		// Appended only when used, so entries written before these fields keep their hash.
		...(c.project ||
		c.about ||
		c.facts.length ||
		c.codeMap.length ||
		c.glossary.length ||
		c.sections.length
			? [
					c.project,
					c.about,
					c.facts,
					c.codeMap.map((x) => [x.path, x.note]),
					c.glossary.map((t) => [t.term, t.definition]),
					c.sections.map((x) => [x.title, x.body])
				]
			: []),
		...(c.body ? ['body', c.body] : []),
		...translationsKey(c.translations),
		// Appended only when used, like the fields above.
		...(c.partOf || c.uses?.length
			? ['relations', c.partOf, c.uses.map((x) => [x.project, x.note])]
			: []),
		...(kind === 'plan'
			? [
					'plan',
					c.target,
					c.stage,
					c.tasks.map((t) => [t.id, t.text, t.done, t.doneOn, t.who, t.project, t.details])
				]
			: [])
	]);
	return createHash('sha256').update(canonical).digest('hex');
}

const translationsKey = (ts: Translations | undefined) => {
	const langs = TRANSLATION_LANGS.filter((l) => ts?.[l]);
	return langs.length
		? ['translations', langs.map((l) => [l, translationText(ts![l]!), ts![l]!.source])]
		: [];
};

/** The hash of the original alone: what a translation says it was made from. */
export const originalHash = (kind: Kind, c: EntryContent) =>
	hashContent(kind, { ...c, translations: {} });

/**
 * Says what each translation was made from. A translation given with its
 * source keeps it; one whose words did not change since `prev` keeps the
 * source it had; any other was just written, from this original.
 */
export function settleTranslations(
	kind: Kind,
	next: EntryContent,
	prev: EntryContent | null
): EntryContent {
	if (!translatable(kind)) return { ...next, translations: {} };
	const original = originalHash(kind, next);
	const out: Translations = {};
	for (const lang of TRANSLATION_LANGS) {
		const t = next.translations?.[lang];
		if (!t) continue;
		const before = prev?.translations?.[lang];
		const same = before && before.source && translationText(before) === translationText(t);
		out[lang] = { ...t, source: t.source || (same ? before.source : original) };
	}
	return { ...next, translations: out };
}

/** The words of every translation, for search and links. */
const translatedText = (c: EntryContent) =>
	TRANSLATION_LANGS.flatMap((l) => {
		const t: Translation | undefined = c.translations?.[l];
		return t
			? [
					t.title,
					t.summary,
					...t.facts,
					...t.codeMap.map((x) => x.note),
					...t.glossary.map((x) => `${x.term} ${x.definition}`),
					...t.sections.map((x) => `${x.title}\n${x.body}`),
					t.body
				]
			: [];
	});

export function envLine(rows: EnvRow[]) {
	return rows.map((r) => `${r.component} ${r.version}${r.note ? ` (${r.note})` : ''}`).join('; ');
}

export function pitfallLine(p: Pitfall) {
	return `- ${p.symptom.replace(/\.$/, '')}: ${p.cause.replace(/\.$/, '')}. Fix: ${p.fix}`;
}

export function ruleLine(r: Rule, i: number) {
	return `R${i + 1} ${r.level.toUpperCase()}: ${r.text}`;
}

export interface Provenance {
	slug: string;
	kind: Kind;
	space: string;
	number: number;
	hash: string;
	reviewers: string[];
	/** Local mode: the entry's file in the repository, where git keeps its history. */
	file?: string;
}

function provenanceLine(c: EntryContent, p: Provenance) {
	return [
		p.file ? `memoria:${p.slug}` : `memoria:${p.slug} r${p.number}`,
		`${p.kind} in ${p.space}`,
		p.file
			? `file ${p.file}`
			: p.reviewers.length
				? `reviewed by ${p.reviewers.join(', ')}`
				: 'not reviewed',
		c.verifiedOn ? `verified ${c.verifiedOn}` : null,
		`sha256:${shortHash(p.hash)}`
	]
		.filter(Boolean)
		.join(' · ');
}

/**
 * The compact form served to agents. Every line has to earn its tokens:
 * no front matter, no repeated labels, the provenance on one line.
 */
export function toMarkdown(
	kind: Kind,
	c: EntryContent,
	p: Provenance,
	opts: { full?: boolean; sections?: string[] } = {}
) {
	if (kind === 'datasheet') return datasheetMarkdown(c, p, opts);
	if (kind === 'article') return articleMarkdown(c, p, opts);
	if (kind === 'plan') return planMarkdown(c, p, opts);
	const out: string[] = [`# ${c.title}`, provenanceLine(c, p), '', c.summary, ''];
	if (c.project) out.push(`Project: ${c.project}`, '');
	if (kind === 'skill') out.push(`Use when: ${c.trigger}`, '');
	if (c.environment.length) out.push(`Applies to: ${envLine(c.environment)}`, '');

	if (kind === 'standard') {
		out.push('## Rules', ...c.rules.map(ruleLine), '');
		if (c.examples) out.push('## Examples', c.examples, '');
	} else {
		out.push(kind === 'skill' ? '## Instructions' : '## Steps', c.steps, '');
		if (c.verify) out.push('## Verify', c.verify, '');
		if (kind === 'skill' && c.files.length) {
			out.push(
				'## Files',
				...c.files.map(
					(f) => `- ${f.path}: ${countTokens(f.content)} tokens, GET /e/${p.slug}/files/${f.path}`
				),
				''
			);
		}
		if (c.pitfalls.length) out.push('## Pitfalls', ...c.pitfalls.map(pitfallLine), '');
	}
	if (c.notes) {
		if (opts.full) out.push('## Notes', c.notes, '');
		else out.push(`Notes: ${countTokens(c.notes)} more tokens with ?full=1`, '');
	}
	return out.join('\n').trimEnd() + '\n';
}

const glossaryText = (c: EntryContent) =>
	c.glossary.map((t) => `- ${t.term}: ${t.definition}`).join('\n');

/** Glossaries this small come inline; larger ones are fetched like a section. */
const GLOSSARY_INLINE = 150;

/** A datasheet's sections, with what each costs to fetch. */
export function sectionIndex(c: EntryContent) {
	const list = c.sections.map((x) => ({
		id: sectionId(x.title),
		title: x.title,
		tokens: countTokens(x.body)
	}));
	const g = glossaryText(c);
	if (g && countTokens(g) > GLOSSARY_INLINE)
		list.push({
			id: 'glossary',
			title: `Glossary, ${c.glossary.length} terms`,
			tokens: countTokens(g)
		});
	return list;
}

/**
 * Datasheets are read in layers: by default the key facts, the stack, the code
 * map and an index of sections with their size; then only the sections asked
 * for. An agent rarely needs a whole datasheet.
 */
function datasheetMarkdown(
	c: EntryContent,
	p: Provenance,
	opts: { full?: boolean; sections?: string[] }
) {
	const about = c.about ? c.about.charAt(0).toUpperCase() + c.about.slice(1) : 'Datasheet';
	const subject = c.project && c.project !== p.slug ? `${about} of ${c.project}.` : `${about}.`;

	if (opts.sections?.length && !opts.full) {
		const wanted = new Set(opts.sections.map((x) => sectionId(x)));
		const out = [`# ${c.title}`, provenanceLine(c, p), ''];
		for (const x of c.sections)
			if (wanted.has(sectionId(x.title))) out.push(`## ${x.title}`, x.body, '');
		if (wanted.has('glossary') && c.glossary.length) out.push('## Glossary', glossaryText(c), '');
		const known = new Set([...c.sections.map((x) => sectionId(x.title)), 'glossary']);
		const missing = [...wanted].filter((w) => !known.has(w));
		if (missing.length)
			out.push(
				`No section ${missing.join(', ')}. Sections: ${sectionIndex(c)
					.map((x) => x.id)
					.join(', ')}.`,
				''
			);
		return out.join('\n').trimEnd() + '\n';
	}

	const out: string[] = [`# ${c.title}`, provenanceLine(c, p), '', `${subject} ${c.summary}`, ''];
	if (c.facts.length) out.push('Key facts:', ...c.facts.map((f) => `- ${f}`), '');
	if (c.environment.length) out.push(`Stack: ${envLine(c.environment)}`, '');
	if (c.partOf) out.push(`Part of: ${c.partOf}`, '');
	if (c.uses.length) out.push(`Uses: ${usesLine(c.uses)}`, '');
	if (c.codeMap.length)
		out.push(
			'Code map:',
			...c.codeMap.map((x) => (x.note ? `- ${x.path}: ${x.note}` : `- ${x.path}`)),
			''
		);
	const g = glossaryText(c);
	if (g && (opts.full || countTokens(g) <= GLOSSARY_INLINE)) out.push('Glossary:', g, '');
	if (opts.full) {
		for (const x of c.sections) out.push(`## ${x.title}`, x.body, '');
	} else {
		const index = sectionIndex(c);
		if (index.length)
			out.push(
				`Sections, fetched with ?section=<id> (several: a,b), or \`get\` with \`section\`:`,
				...index.map((x) => `- ${x.id}: ${x.title}, ${x.tokens} tokens`),
				''
			);
	}
	return out.join('\n').trimEnd() + '\n';
}

/** "accounts (sign-in and crypto), images-tauri": the projects a project is built on. */
export const usesLine = (xs: { project: string; note: string }[]) =>
	xs.map((x) => (x.note ? `${x.project} (${x.note})` : x.project)).join(', ');

/** A task in one line, as agents read it: "- [ ] #4 @mara +boarding-app Create the key". */
export function taskLine(t: Task, opts: { plan?: string } = {}) {
	return [
		`- [${t.done ? 'x' : ' '}]`,
		opts.plan ? `${opts.plan}#${t.id}` : `#${t.id}`,
		t.done && t.doneOn ? t.doneOn : null,
		t.who ? `@${t.who}` : null,
		t.project ? `+${t.project}` : null,
		t.text
	]
		.filter(Boolean)
		.join(' ');
}

/** Details under a task, indented as in a Markdown list. */
export const taskDetails = (t: Task) => (t.details ? t.details.replace(/^(?=.)/gm, '  ') : '');

/** "3 of 12 done". */
export const progress = (tasks: Task[]) =>
	`${tasks.filter((t) => t.done).length} of ${tasks.length} done`;

/**
 * A plan as agents read it: where it stands, its open tasks with their details
 * (the commands are there), the done ones by number only, and its text in
 * parts like an article's.
 */
function planMarkdown(
	c: EntryContent,
	p: Provenance,
	opts: { full?: boolean; sections?: string[] }
) {
	const { lead, parts } = articleParts(c.body);
	const head = [`# ${c.title}`, provenanceLine(c, p), ''];
	if (opts.sections?.length && !opts.full) {
		const wanted = new Set(opts.sections.map((x) => sectionId(x)));
		const out = [...head];
		if (wanted.has('lead') && lead) out.push(lead, '');
		for (const x of parts) if (wanted.has(x.id)) out.push(`## ${x.title}`, x.body, '');
		if (wanted.has('done')) {
			out.push('## Done');
			for (const t of c.tasks.filter((x) => x.done)) out.push(taskLine(t));
			out.push('');
		}
		const missing = [...wanted].filter(
			(w) => w !== 'lead' && w !== 'done' && !parts.some((x) => x.id === w)
		);
		if (missing.length)
			out.push(
				`No part ${missing.join(', ')}. Parts: ${['lead', ...parts.map((x) => x.id), 'done'].join(', ')}.`,
				''
			);
		return out.join('\n').trimEnd() + '\n';
	}
	const stage = c.stage ? c.stage.charAt(0).toUpperCase() + c.stage.slice(1) : 'Plan';
	const of = [
		`${stage} plan`,
		c.project && c.project !== p.slug ? ` of ${c.project}` : '',
		c.target ? `, for ${c.target}` : ''
	].join('');
	const out = [...head, `${of}. ${c.summary}`, ''];
	const touches = [...new Set(c.tasks.map((t) => t.project).filter(Boolean))];
	if (touches.length) out.push(`Touches: ${touches.join(', ')}`, '');

	const open = c.tasks.filter((t) => !t.done);
	const done = c.tasks.filter((t) => t.done);
	if (c.tasks.length) {
		out.push(`## Tasks, ${progress(c.tasks)}`);
		for (const t of open) {
			out.push(taskLine(t));
			if (t.details) out.push(taskDetails(t));
		}
		if (done.length) {
			if (opts.full) for (const t of done) out.push(taskLine(t));
			else
				out.push(
					`Done: ${done.map((t) => `#${t.id}`).join(', ')}; their text with \`section\` done.`
				);
		}
		out.push(
			'Tick with `task`. @agent tasks are yours to do; a task for a person is theirs: prepare it, never run it for them.',
			''
		);
	}
	if (c.body) {
		if (opts.full || !parts.length || countTokens(c.body) <= ARTICLE_WHOLE) out.push(c.body, '');
		else {
			const leadInline = lead && countTokens(lead) <= ARTICLE_LEAD;
			if (leadInline) out.push(lead, '');
			out.push(
				'Parts, fetched with ?section=<id> (several: a,b), or `get` with `section`:',
				...(lead && !leadInline ? [`- lead: Introduction, ${countTokens(lead)} tokens`] : []),
				...parts.map((x) => `- ${x.id}: ${x.title}, ${countTokens(x.body)} tokens`),
				''
			);
		}
	}
	return out.join('\n').trimEnd() + '\n';
}

/** A part of an article: the text under one of its ## headings. */
export interface ArticlePart {
	id: string;
	title: string;
	body: string;
}

/**
 * An article's lead (the text before its first ## heading) and its parts, in
 * order. Headings inside code fences do not count; two parts with the same
 * title get distinct ids.
 */
export function articleParts(body: string): { lead: string; parts: ArticlePart[] } {
	const lead: string[] = [];
	const parts: { title: string; lines: string[] }[] = [];
	let fence: string | null = null;
	for (const line of body.split('\n')) {
		const f = /^ {0,3}(`{3,}|~{3,})/.exec(line)?.[1];
		if (fence) {
			if (f && f[0] === fence[0] && f.length >= fence.length && /^\s*[`~]+\s*$/.test(line))
				fence = null;
		} else if (f) fence = f;
		else {
			const h = /^##\s+(.+?)\s*#*\s*$/.exec(line);
			if (h && !line.startsWith('###')) {
				parts.push({ title: h[1], lines: [] });
				continue;
			}
		}
		(parts.length ? parts[parts.length - 1].lines : lead).push(line);
	}
	const seen = new Map<string, number>();
	return {
		lead: lead.join('\n').trim(),
		parts: parts.map((x) => {
			const base = sectionId(x.title);
			const n = (seen.get(base) ?? 0) + 1;
			seen.set(base, n);
			return {
				id: n === 1 ? base : `${base}-${n}`,
				title: x.title,
				body: x.lines.join('\n').trim()
			};
		})
	};
}

/** An article this small, or without parts, comes whole. */
const ARTICLE_WHOLE = 800;
/** A lead this small comes with the index; a longer one is a part of its own. */
const ARTICLE_LEAD = 400;

/**
 * Articles are written for people, so agents read them like datasheets: the
 * lead and an index of parts with their size, then only the parts asked for.
 * The lead is fetched as the part "lead" when it is too long to come inline.
 */
function articleMarkdown(
	c: EntryContent,
	p: Provenance,
	opts: { full?: boolean; sections?: string[] }
) {
	const { lead, parts } = articleParts(c.body);
	const head = [`# ${c.title}`, provenanceLine(c, p), ''];
	if (opts.sections?.length && !opts.full) {
		const wanted = new Set(opts.sections.map((x) => sectionId(x)));
		const out = [...head];
		if (wanted.has('lead') && lead) out.push(lead, '');
		for (const x of parts) if (wanted.has(x.id)) out.push(`## ${x.title}`, x.body, '');
		const missing = [...wanted].filter((w) => w !== 'lead' && !parts.some((x) => x.id === w));
		if (missing.length)
			out.push(
				`No part ${missing.join(', ')}. Parts: ${['lead', ...parts.map((x) => x.id)].join(', ')}.`,
				''
			);
		return out.join('\n').trimEnd() + '\n';
	}
	const of = c.project && c.project !== p.slug ? `Article about ${c.project}.` : 'Article.';
	const out = [...head, `${of} ${c.summary}`, ''];
	if (opts.full || !parts.length || countTokens(c.body) <= ARTICLE_WHOLE) {
		out.push(c.body, '');
		return out.join('\n').trimEnd() + '\n';
	}
	const leadInline = lead && countTokens(lead) <= ARTICLE_LEAD;
	if (leadInline) out.push(lead, '');
	out.push(
		'Parts, fetched with ?section=<id> (several: a,b), or `get` with `section`:',
		...(lead && !leadInline ? [`- lead: Introduction, ${countTokens(lead)} tokens`] : []),
		...parts.map((x) => `- ${x.id}: ${x.title}, ${countTokens(x.body)} tokens`),
		''
	);
	return out.join('\n').trimEnd() + '\n';
}

/** A Claude Code / Agent Skills SKILL.md. */
export function toSkillMd(c: EntryContent, p: Provenance) {
	const description = c.trigger.replace(/\s+/g, ' ').trim();
	const out = [
		'---',
		`name: ${p.slug}`,
		`description: ${JSON.stringify(description)}`,
		'---',
		'',
		`# ${c.title}`,
		'',
		`Source: ${provenanceLine(c, p)}`,
		'',
		c.summary,
		''
	];
	if (c.environment.length) out.push(`Applies to: ${envLine(c.environment)}`, '');
	out.push('## Instructions', '', c.steps, '');
	if (c.verify) out.push('## Verify', '', c.verify, '');
	if (c.files.length) out.push('## Files', '', ...c.files.map((f) => `- \`${f.path}\``), '');
	if (c.pitfalls.length) out.push('## Pitfalls', '', ...c.pitfalls.map(pitfallLine), '');
	if (c.notes) out.push('## Notes', '', c.notes, '');
	return out.join('\n').trimEnd() + '\n';
}

/** One block per standard: its rules only, examples left to a fetch. */
export function standardDigest(c: EntryContent, p: Provenance) {
	return [
		`## ${c.title} (memoria:${p.slug} r${p.number}, ${p.space})`,
		c.environment.length ? `Applies to: ${envLine(c.environment)}` : null,
		...c.rules.map(ruleLine),
		c.examples ? `Examples: GET /e/${p.slug}.md` : null
	]
		.filter(Boolean)
		.join('\n');
}

const tokenCache = new Map<string, number>();

/** Tokens in o200k_base. Other models' tokenizers give different counts. */
export function countTokens(s: string) {
	const key = createHash('sha1').update(s).digest('base64');
	let n = tokenCache.get(key);
	if (n === undefined) {
		n = encode(s).length;
		if (tokenCache.size > 5000) tokenCache.clear();
		tokenCache.set(key, n);
	}
	return n;
}

/** Plain text of the body, for the search index. */
export function searchBody(c: EntryContent) {
	return [
		c.trigger,
		envLine(c.environment),
		c.steps,
		c.verify,
		...c.rules.map((r) => r.text),
		c.examples,
		...c.pitfalls.map((p) => `${p.symptom} ${p.cause} ${p.fix}`),
		...c.files.map((f) => f.path),
		c.notes,
		...c.facts,
		...c.codeMap.map((x) => `${x.path} ${x.note}`),
		...c.glossary.map((t) => `${t.term} ${t.definition}`),
		...c.sections.map((x) => `${x.title}\n${x.body}`),
		c.body,
		...c.uses.map((x) => `${x.project} ${x.note}`),
		...c.tasks.map((t) => `${t.text}\n${t.details}`),
		...translatedText(c)
	]
		.filter(Boolean)
		.join('\n');
}

export const WIKILINK = /\[\[([a-z0-9]+(?:-[a-z0-9]+)*)(?:\|([^\]\n]{1,80}))?\]\]/g;

/** Every [[slug]] the content links to. */
export function linkedSlugs(c: EntryContent) {
	const text = [
		c.summary,
		c.trigger,
		c.steps,
		c.verify,
		c.examples,
		c.notes,
		...c.rules.map((r) => r.text),
		...c.pitfalls.map((p) => `${p.cause} ${p.fix}`),
		...c.facts,
		...c.glossary.map((t) => t.definition),
		...c.sections.map((x) => x.body),
		c.body,
		...c.tasks.map((t) => `${t.text}\n${t.details}`),
		...translatedText(c)
	].join('\n');
	return [...new Set([...text.matchAll(WIKILINK)].map((m) => m[1]))];
}
