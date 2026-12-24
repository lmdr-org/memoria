import type { About, EntryContent, Kind, RuleLevel, Stage } from '#lib/entry.ts';

/** What the editor shows: raw strings, as typed. */
export interface FormValues {
	kind: Kind;
	space: string;
	slug: string;
	base: string;
	title: string;
	summary: string;
	tags: string;
	environment: { component: string; version: string; note: string }[];
	trigger: string;
	steps: string;
	verify: string;
	pitfalls: { symptom: string; cause: string; fix: string }[];
	rules: { level: RuleLevel; text: string }[];
	examples: string;
	files: { path: string; content: string }[];
	notes: string;
	verifiedOn: string;
	message: string;
	/** Any kind: the project datasheet it belongs to. */
	project: string;
	/** Datasheets. Key facts are typed one per line. */
	about: About | '';
	facts: string;
	codeMap: { path: string; note: string }[];
	glossary: { term: string; definition: string }[];
	sections: { title: string; body: string }[];
	/** Articles and plans. */
	body: string;
	/** Project datasheets: the suite it is part of, the projects it uses. */
	partOf: string;
	uses: { project: string; note: string }[];
	/** Plans. */
	target: string;
	stage: Stage | '';
	tasks: {
		id: string;
		text: string;
		done: boolean;
		doneOn: string;
		who: string;
		project: string;
		details: string;
	}[];
}

const s = (form: FormData, key: string) => {
	const v = form.get(key);
	return typeof v === 'string' ? v : '';
};

const KIND_SET = new Set(['article', 'recipe', 'standard', 'skill', 'datasheet', 'plan']);
const ABOUT_SET = new Set(['project', 'feature', 'domain']);
const STAGE_SET = new Set(['planned', 'active', 'done', 'dropped']);

export function readForm(form: FormData): FormValues {
	const environment: FormValues['environment'] = [];
	const pitfalls: FormValues['pitfalls'] = [];
	const rules: FormValues['rules'] = [];
	const files: FormValues['files'] = [];
	const codeMap: FormValues['codeMap'] = [];
	const glossary: FormValues['glossary'] = [];
	const sections: FormValues['sections'] = [];
	const uses: FormValues['uses'] = [];
	const tasks: FormValues['tasks'] = [];
	for (let i = 0; i < 200; i++) {
		const t = {
			id: s(form, `task.${i}.id`),
			text: s(form, `task.${i}.text`),
			done: s(form, `task.${i}.done`) === 'on',
			doneOn: s(form, `task.${i}.doneOn`),
			who: s(form, `task.${i}.who`),
			project: s(form, `task.${i}.project`),
			details: s(form, `task.${i}.details`)
		};
		if (t.text.trim() || t.details.trim()) tasks.push(t);
	}
	for (let i = 0; i < 30; i++) {
		const u = { project: s(form, `use.${i}.project`), note: s(form, `use.${i}.note`) };
		if (u.project.trim() || u.note.trim()) uses.push(u);
	}
	for (let i = 0; i < 80; i++) {
		const code = { path: s(form, `code.${i}.path`), note: s(form, `code.${i}.note`) };
		if (code.path.trim() || code.note.trim()) codeMap.push(code);
		const term = { term: s(form, `term.${i}.term`), definition: s(form, `term.${i}.definition`) };
		if (term.term.trim() || term.definition.trim()) glossary.push(term);
		const sec = { title: s(form, `sec.${i}.title`), body: s(form, `sec.${i}.body`) };
		if (sec.title.trim() || sec.body.trim()) sections.push(sec);
	}
	for (let i = 0; i < 60; i++) {
		const row = {
			component: s(form, `env.${i}.component`),
			version: s(form, `env.${i}.version`),
			note: s(form, `env.${i}.note`)
		};
		if (row.component.trim() || row.version.trim() || row.note.trim()) environment.push(row);
		const p = {
			symptom: s(form, `pit.${i}.symptom`),
			cause: s(form, `pit.${i}.cause`),
			fix: s(form, `pit.${i}.fix`)
		};
		if (p.symptom.trim() || p.cause.trim() || p.fix.trim()) pitfalls.push(p);
		const level = s(form, `rule.${i}.level`);
		const text = s(form, `rule.${i}.text`);
		if (text.trim())
			rules.push({
				level: (['must', 'should', 'may'].includes(level) ? level : 'must') as RuleLevel,
				text
			});
		const f = { path: s(form, `file.${i}.path`), content: s(form, `file.${i}.content`) };
		if (f.path.trim() || f.content.trim()) files.push(f);
	}
	const kind = s(form, 'kind');
	return {
		kind: (KIND_SET.has(kind) ? kind : 'recipe') as Kind,
		space: s(form, 'space'),
		slug: s(form, 'slug'),
		base: s(form, 'base'),
		title: s(form, 'title'),
		summary: s(form, 'summary'),
		tags: s(form, 'tags'),
		environment,
		trigger: s(form, 'trigger'),
		steps: s(form, 'steps'),
		verify: s(form, 'verify'),
		pitfalls,
		rules,
		examples: s(form, 'examples'),
		files,
		notes: s(form, 'notes'),
		verifiedOn: s(form, 'verifiedOn'),
		message: s(form, 'message'),
		project: s(form, 'project'),
		about: (ABOUT_SET.has(s(form, 'about')) ? s(form, 'about') : '') as About | '',
		facts: s(form, 'facts'),
		codeMap,
		glossary,
		sections,
		body: s(form, 'body'),
		partOf: s(form, 'partOf'),
		uses,
		target: s(form, 'target'),
		stage: (STAGE_SET.has(s(form, 'stage')) ? s(form, 'stage') : '') as Stage | '',
		tasks
	};
}

/** The shape parseContent expects. */
export function toContentInput(v: FormValues) {
	return {
		title: v.title,
		summary: v.summary,
		environment: v.environment.map((r) => ({
			component: r.component,
			version: r.version,
			note: r.note || undefined
		})),
		trigger: v.trigger,
		steps: v.steps,
		verify: v.verify,
		pitfalls: v.pitfalls,
		rules: v.rules,
		examples: v.examples,
		files: v.files,
		notes: v.notes,
		tags: v.tags.split(/[,\s]+/).filter(Boolean),
		verifiedOn: v.verifiedOn || null,
		project: v.project || null,
		about: v.about || undefined,
		facts: v.facts
			.split('\n')
			.map((l) => l.replace(/^\s*[-*•]\s+/, '').trim())
			.filter(Boolean),
		codeMap: v.codeMap,
		glossary: v.glossary,
		sections: v.sections,
		body: v.body,
		partOf: v.partOf || null,
		uses: v.uses,
		target: v.target,
		stage: v.stage || undefined,
		tasks: v.tasks.map((t) => ({
			id: Number(t.id) || 0,
			text: t.text,
			done: t.done,
			doneOn: t.done ? t.doneOn || null : null,
			who: t.who,
			project: t.project || null,
			details: t.details
		}))
	};
}

export function fromContent(
	kind: Kind,
	space: string,
	c: EntryContent,
	slug: string,
	base: number | null
): FormValues {
	return {
		kind,
		space,
		slug,
		base: base ? String(base) : '',
		title: c.title,
		summary: c.summary,
		tags: c.tags.join(', '),
		environment: c.environment.map((r) => ({
			component: r.component,
			version: r.version,
			note: r.note ?? ''
		})),
		trigger: c.trigger,
		steps: c.steps,
		verify: c.verify,
		pitfalls: c.pitfalls.map((p) => ({ ...p })),
		rules: c.rules.map((r) => ({ ...r })),
		examples: c.examples,
		files: c.files.map((f) => ({ ...f })),
		notes: c.notes,
		verifiedOn: c.verifiedOn ?? '',
		message: '',
		project: c.project ?? '',
		about: c.about ?? '',
		facts: c.facts.join('\n'),
		codeMap: c.codeMap.map((x) => ({ ...x })),
		glossary: c.glossary.map((t) => ({ ...t })),
		sections: c.sections.map((x) => ({ ...x })),
		body: c.body,
		partOf: c.partOf ?? '',
		uses: c.uses.map((x) => ({ ...x })),
		target: c.target,
		stage: c.stage ?? '',
		tasks: c.tasks.map((t) => ({
			id: String(t.id),
			text: t.text,
			done: t.done,
			doneOn: t.doneOn ?? '',
			who: t.who,
			project: t.project ?? '',
			details: t.details
		}))
	};
}

export function emptyValues(kind: Kind, space: string, title = '', slug = ''): FormValues {
	return {
		kind,
		space,
		slug,
		base: '',
		title,
		summary: '',
		tags: '',
		environment: [{ component: '', version: '', note: '' }],
		trigger: '',
		steps: kind === 'standard' ? '' : '1. ',
		verify: '',
		pitfalls: [{ symptom: '', cause: '', fix: '' }],
		rules: [{ level: 'must', text: '' }],
		examples: '',
		files: [],
		notes: '',
		verifiedOn: '',
		message: '',
		project: '',
		about: kind === 'datasheet' ? 'project' : '',
		facts: '',
		codeMap: [],
		glossary: [],
		sections: [],
		body: '',
		partOf: '',
		uses: [],
		target: '',
		stage: kind === 'plan' ? 'active' : '',
		tasks: []
	};
}
