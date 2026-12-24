// Shapes shared by the server, the forms and the pages.

export type Kind = 'article' | 'recipe' | 'standard' | 'skill' | 'datasheet' | 'plan';

export const KINDS: Kind[] = ['article', 'recipe', 'standard', 'skill', 'datasheet', 'plan'];

export const KIND_LABELS: Record<Kind, { one: string; many: string; blurb: string }> = {
	article: {
		one: 'Article',
		many: 'Articles',
		blurb:
			'Explains a subject to people: the context, how things fit, examples of use. Free Markdown.'
	},
	recipe: {
		one: 'Recipe',
		many: 'Recipes',
		blurb:
			'Solves one problem: the versions it applies to, the steps, how to check, what goes wrong.'
	},
	standard: {
		one: 'Standard',
		many: 'Standards',
		blurb: 'Rules to apply wherever they are in scope, with examples and the reasons behind them.'
	},
	skill: {
		one: 'Skill',
		many: 'Skills',
		blurb: 'A procedure for an agent: when to use it, the instructions, the files it needs.'
	},
	datasheet: {
		one: 'Datasheet',
		many: 'Datasheets',
		blurb:
			'Describes a project, a feature or a business domain: key facts, how it is built, where its code lives.'
	},
	plan: {
		one: 'Plan',
		many: 'Plans',
		blurb:
			'Work still to do in a project: a version or a workstream, why, how, and its tasks, ticked as they are done.'
	}
};

/**
 * Articles, recipes and datasheets are reviewed like a wiki: by reviewers,
 * after they go live for people. Standards and skills wait for the owners of
 * their space.
 */
export const reviewedByReviewers = (kind: Kind) =>
	kind === 'article' || kind === 'recipe' || kind === 'datasheet' || kind === 'plan';

/** What a datasheet describes. */
export type About = 'project' | 'feature' | 'domain';

export const ABOUTS: About[] = ['project', 'feature', 'domain'];

export const ABOUT_LABELS: Record<About, { one: string; many: string; blurb: string }> = {
	project: {
		one: 'Project',
		many: 'Projects',
		blurb: 'What it is for, how it is built, its vocabulary.'
	},
	feature: {
		one: 'Feature',
		many: 'Features',
		blurb: 'One capability of a project, such as authentication: how it works, how to reuse it.'
	},
	domain: {
		one: 'Domain',
		many: 'Domains',
		blurb: 'Business knowledge that spans projects: rules, terms, processes.'
	}
};

/** Where a plan stands. */
export type Stage = 'planned' | 'active' | 'done' | 'dropped';

export const STAGES: Stage[] = ['active', 'planned', 'done', 'dropped'];

export const STAGE_LABELS: Record<Stage, { one: string; blurb: string }> = {
	active: { one: 'Active', blurb: 'Being worked on now.' },
	planned: { one: 'Planned', blurb: 'Decided, not started.' },
	done: { one: 'Done', blurb: 'Finished: kept for the record.' },
	dropped: { one: 'Dropped', blurb: 'Given up: kept for the reasons.' }
};

/** A plan that still has work in it. */
export const isOpenStage = (s: Stage | null) => s === 'active' || s === 'planned';

/**
 * One thing to do in a plan. Its number stays with it when tasks are added,
 * moved or removed, so "#4 of booking-api-2-4-0" keeps meaning the same task.
 */
export interface Task {
	id: number;
	text: string;
	done: boolean;
	/** The day it was ticked. */
	doneOn: string | null;
	/** Who does it: "agent", a person's handle, or nobody yet (""). */
	who: string;
	/** The project it is done in, when the plan spans several. */
	project: string | null;
	/** Markdown: the commands to run, the entries to create, what "done" means. */
	details: string;
}

/** Who a task is for, as people read it. */
export const whoLabel = (who: string) => (who === 'agent' ? 'Agent' : who ? `@${who}` : '');

/** A project another one is built on, and what for. */
export interface Relation {
	project: string;
	note: string;
}

export interface EnvRow {
	component: string;
	version: string;
	note?: string;
}

export interface Pitfall {
	symptom: string;
	cause: string;
	fix: string;
}

export type RuleLevel = 'must' | 'should' | 'may';

export interface Rule {
	level: RuleLevel;
	text: string;
}

export interface SkillFile {
	path: string;
	content: string;
}

/** Datasheets: where something lives in the code, so an agent reads it there. */
export interface CodeRef {
	path: string;
	note: string;
}

export interface Term {
	term: string;
	definition: string;
}

/** Datasheets: a titled part an agent can fetch on its own. */
export interface DocSection {
	title: string;
	body: string;
}

/**
 * Entries are written in English, the language agents read. People can also
 * read articles and datasheets in another language, from a translation kept
 * with each revision.
 */
export type Lang = 'en' | 'fr';

/** The languages an entry can be translated into. */
export type TranslationLang = Exclude<Lang, 'en'>;

export const TRANSLATION_LANGS: TranslationLang[] = ['fr'];

export const LANG_NAMES: Record<Lang, { native: string; english: string }> = {
	en: { native: 'English', english: 'English' },
	fr: { native: 'Français', english: 'French' }
};

export const isLang = (s: unknown): s is Lang => s === 'en' || s === 'fr';

/** A lang attribute for text that is not in the page's English, else none. */
export const langAttr = (l: Lang) => (l === 'en' ? undefined : l);

export const isTranslationLang = (s: unknown): s is TranslationLang =>
	(TRANSLATION_LANGS as unknown[]).includes(s);

/** Articles and datasheets explain things to people, so they can be translated. */
export const translatable = (kind: Kind) => kind === 'article' || kind === 'datasheet';

/**
 * An article or a datasheet in another language. The stack, the paths of the
 * code map, the tags and the project are the original's: only words change.
 */
export interface Translation {
	title: string;
	summary: string;
	/** Articles. */
	body: string;
	/** Datasheets. */
	facts: string[];
	/** The original's paths, each with its note in this language. */
	codeMap: CodeRef[];
	glossary: Term[];
	sections: DocSection[];
	/** The hash of the original it was translated from, to tell when the original moved on. */
	source: string;
}

export type Translations = Partial<Record<TranslationLang, Translation>>;

/** What a translation changes in its original, for people reading it. */
export function applyTranslation(c: EntryContent, t: Translation): EntryContent {
	const notes = new Map(t.codeMap.map((x) => [x.path, x.note]));
	return {
		...c,
		title: t.title || c.title,
		summary: t.summary || c.summary,
		body: t.body || c.body,
		facts: t.facts.length ? t.facts : c.facts,
		codeMap: c.codeMap.map((x) => ({ path: x.path, note: notes.get(x.path) || x.note })),
		glossary: t.glossary.length ? t.glossary : c.glossary,
		sections: t.sections.length ? t.sections : c.sections
	};
}

/** The words of a translation, without where it came from: to tell whether it changed. */
export const translationText = (t: Translation) =>
	JSON.stringify([
		t.title,
		t.summary,
		t.body,
		t.facts,
		t.codeMap.map((x) => [x.path, x.note]),
		t.glossary.map((x) => [x.term, x.definition]),
		t.sections.map((x) => [x.title, x.body])
	]);

export function emptyTranslation(): Translation {
	return {
		title: '',
		summary: '',
		body: '',
		facts: [],
		codeMap: [],
		glossary: [],
		sections: [],
		source: ''
	};
}

export interface EntryContent {
	title: string;
	summary: string;
	environment: EnvRow[];
	/** Skills: when an agent should use it. */
	trigger: string;
	/** Recipes: the procedure. Skills: the instructions. */
	steps: string;
	verify: string;
	pitfalls: Pitfall[];
	/** Standards. */
	rules: Rule[];
	examples: string;
	/** Skills: supporting files shipped next to SKILL.md. */
	files: SkillFile[];
	notes: string;
	tags: string[];
	verifiedOn: string | null;
	/** Any kind: the slug of the project datasheet this entry belongs to. */
	project: string | null;
	/** Datasheets. */
	about: About | null;
	facts: string[];
	codeMap: CodeRef[];
	glossary: Term[];
	sections: DocSection[];
	/** Articles: the whole text, free Markdown; its ## headings make its sections. */
	body: string;
	/** Articles and datasheets: the same text in other languages, for people. */
	translations: Translations;
	/** Project datasheets: the suite or group it belongs to (a project's slug). */
	partOf: string | null;
	/** Project datasheets: the projects it is built on. */
	uses: Relation[];
	/** Plans: the version it aims at, such as 0.7.0; empty for a workstream. */
	target: string;
	stage: Stage | null;
	tasks: Task[];
}

export type FindingSeverity = 'block' | 'flag';

export interface Finding {
	rule: string;
	severity: FindingSeverity;
	field: string;
	message: string;
	excerpt?: string;
}

export type RevisionStatus =
	'pending' | 'current' | 'superseded' | 'rejected' | 'withdrawn' | 'reverted';

/** What a visitor is told about a revision. */
export type StateName =
	| 'reviewed'
	| 'unreviewed'
	| 'preview'
	| 'pending'
	| 'superseded'
	| 'rejected'
	| 'withdrawn'
	| 'reverted'
	| 'suspended'
	| 'objected';

export const FIELD_LABELS: Record<keyof EntryContent, string> = {
	title: 'Title',
	summary: 'Summary',
	environment: 'Applies to',
	trigger: 'When to use',
	steps: 'Procedure',
	verify: 'Verification',
	pitfalls: 'Pitfalls',
	rules: 'Rules',
	examples: 'Examples',
	files: 'Files',
	notes: 'Notes',
	tags: 'Tags',
	verifiedOn: 'Verified on',
	project: 'Project',
	about: 'Subject',
	facts: 'Key facts',
	codeMap: 'Code map',
	glossary: 'Glossary',
	sections: 'Sections',
	body: 'Text',
	translations: 'Translations',
	partOf: 'Part of',
	uses: 'Uses',
	target: 'Target',
	stage: 'Stage',
	tasks: 'Tasks'
};

/** Which content fields each kind uses, in reading order. */
export const KIND_FIELDS: Record<Kind, (keyof EntryContent)[]> = {
	article: ['title', 'summary', 'tags', 'project', 'body'],
	recipe: [
		'title',
		'summary',
		'tags',
		'project',
		'environment',
		'steps',
		'verify',
		'pitfalls',
		'notes',
		'verifiedOn'
	],
	standard: [
		'title',
		'summary',
		'tags',
		'project',
		'environment',
		'rules',
		'examples',
		'notes',
		'verifiedOn'
	],
	skill: [
		'title',
		'summary',
		'tags',
		'project',
		'trigger',
		'environment',
		'steps',
		'verify',
		'files',
		'pitfalls',
		'notes',
		'verifiedOn'
	],
	datasheet: [
		'title',
		'summary',
		'tags',
		'about',
		'project',
		'partOf',
		'facts',
		'environment',
		'uses',
		'codeMap',
		'glossary',
		'sections',
		'verifiedOn'
	],
	plan: ['title', 'summary', 'tags', 'project', 'target', 'stage', 'body', 'tasks']
};

/** A section's address: "Data model" is fetched as data-model. */
export function sectionId(title: string) {
	return (
		title
			.toLowerCase()
			.normalize('NFKD')
			.replace(/[\u0300-\u036f]/g, '')
			.replace(/[^a-z0-9]+/g, '-')
			.replace(/^-+|-+$/g, '')
			.slice(0, 60) || 'section'
	);
}

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function shortHash(hash: string) {
	return hash.slice(0, 12);
}

export function formatDate(value: Date | number | string | null | undefined) {
	if (value === null || value === undefined) return '';
	const d = value instanceof Date ? value : new Date(value);
	return d.toISOString().slice(0, 10);
}

/** Capitalises the first letter, for counts that open a sentence. */
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

/** "two reviewers", "one approval", "12 entries". */
export function counted(n: number, singular: string, plural = singular + 's') {
	return `${WORDS[n] ?? n} ${n === 1 ? singular : plural}`;
}

export function emptyContent(): EntryContent {
	return {
		title: '',
		summary: '',
		environment: [],
		trigger: '',
		steps: '',
		verify: '',
		pitfalls: [],
		rules: [],
		examples: '',
		files: [],
		notes: '',
		tags: [],
		verifiedOn: null,
		project: null,
		about: null,
		facts: [],
		codeMap: [],
		glossary: [],
		sections: [],
		body: '',
		translations: {},
		partOf: null,
		uses: [],
		target: '',
		stage: null,
		tasks: []
	};
}

/** A datasheet's own headings, and the other words of a sheet, in the language it is read in. */
export const SHEET_WORDS: Record<
	Lang,
	{
		facts: string;
		stack: string;
		codeMap: string;
		glossary: string;
		members: string;
		path: string;
		holds: string;
		term: string;
		meaning: string;
		factsAux: string;
		codeMapAux: string;
		terms: (n: number) => string;
		relations: string;
		uses: string;
		usedBy: string;
		partOf: string;
		madeOf: string;
		project: string;
		whatFor: string;
		groups: Record<
			'articles' | 'features' | 'domains' | 'standards' | 'recipes' | 'skills' | 'plans',
			string
		>;
	}
> = {
	en: {
		facts: 'Key facts',
		stack: 'Stack',
		codeMap: 'Code map',
		glossary: 'Glossary',
		members: 'In this project',
		path: 'Path',
		holds: 'What it holds',
		term: 'Term',
		meaning: 'Meaning',
		factsAux: 'what agents read first',
		codeMapAux: 'read the code there',
		terms: (n) => counted(n, 'term'),
		relations: 'Relations',
		uses: 'Uses',
		usedBy: 'Used by',
		partOf: 'Part of',
		madeOf: 'Made of',
		project: 'Project',
		whatFor: 'What for',
		groups: {
			plans: 'Plans',
			articles: 'Articles',
			features: 'Features',
			domains: 'Domains',
			standards: 'Standards',
			recipes: 'Recipes',
			skills: 'Skills'
		}
	},
	fr: {
		facts: 'Faits clés',
		stack: 'Stack technique',
		codeMap: 'Plan du code',
		glossary: 'Glossaire',
		members: 'Dans ce projet',
		path: 'Chemin',
		holds: 'Contenu',
		term: 'Terme',
		meaning: 'Sens',
		factsAux: 'ce que les agents lisent d’abord',
		codeMapAux: 'le code est là',
		terms: (n) => `${n} terme${n === 1 ? '' : 's'}`,
		relations: 'Relations',
		uses: 'Utilise',
		usedBy: 'Utilisé par',
		partOf: 'Fait partie de',
		madeOf: 'Composé de',
		project: 'Projet',
		whatFor: 'Pour quoi',
		groups: {
			plans: 'Plans',
			articles: 'Articles',
			features: 'Fonctionnalités',
			domains: 'Domaines',
			standards: 'Standards',
			recipes: 'Recettes',
			skills: 'Skills'
		}
	}
};

/**
 * Who has to approve, as the end of a sentence: "…when an owner of Infra approves it".
 * Admins count as owners, so a space without owners falls to them.
 */
export function approvalClause(kind: Kind, space: string, owners: number, quorum: number) {
	if (reviewedByReviewers(kind))
		return `${quorum === 1 ? 'a reviewer approves' : `${counted(quorum, 'reviewer')} approve`} it`;
	if (owners)
		return `${quorum === 1 ? `an owner of ${space} approves` : `${counted(quorum, 'owner')} of ${space} approve`} it`;
	return `${quorum === 1 ? 'an admin approves' : `${counted(quorum, 'admin')} approve`} it; ${space} has no owners yet`;
}

/** A field's name as each kind's sheet calls it. */
export function fieldLabel(kind: Kind, key: keyof EntryContent) {
	if (key === 'environment')
		return kind === 'recipe'
			? 'Operating conditions'
			: kind === 'standard'
				? 'Scope'
				: kind === 'datasheet'
					? 'Stack'
					: 'Applies to';
	if (key === 'steps') return kind === 'skill' ? 'Instructions' : 'Procedure';
	if (key === 'notes') return kind === 'standard' ? 'Rationale and exceptions' : 'Notes';
	if (key === 'trigger') return 'When to use it';
	return FIELD_LABELS[key];
}
