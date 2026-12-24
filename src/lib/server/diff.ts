import { diffLines, diffWordsWithSpace } from 'diff';
import {
	KIND_FIELDS,
	LANG_NAMES,
	TRANSLATION_LANGS,
	fieldLabel,
	translatable,
	type EntryContent,
	type Kind
} from '#lib/entry.ts';
import { reveal } from './lint.ts';
import { serializeTranslation, taskMarkdown } from './memoria-md.ts';

export interface DiffPart {
	value: string;
	added?: boolean;
	removed?: boolean;
}

export interface FieldDiff {
	key: string;
	label: string;
	changed: boolean;
	parts: DiffPart[];
}

const asText: Record<keyof EntryContent, (c: EntryContent) => string> = {
	title: (c) => c.title,
	summary: (c) => c.summary,
	environment: (c) =>
		c.environment
			.map((r) => [r.component, r.version, r.note ?? ''].join(' | ').replace(/ \| $/, ''))
			.join('\n'),
	trigger: (c) => c.trigger,
	steps: (c) => c.steps,
	verify: (c) => c.verify,
	pitfalls: (c) =>
		c.pitfalls.map((p) => `Symptom: ${p.symptom}\nCause: ${p.cause}\nFix: ${p.fix}`).join('\n\n'),
	rules: (c) => c.rules.map((r, i) => `R${i + 1} ${r.level.toUpperCase()}: ${r.text}`).join('\n'),
	examples: (c) => c.examples,
	files: (c) => c.files.map((f) => `── ${f.path}\n${f.content}`).join('\n\n'),
	notes: (c) => c.notes,
	tags: (c) => c.tags.join(', '),
	verifiedOn: (c) => c.verifiedOn ?? '',
	project: (c) => c.project ?? '',
	about: (c) => c.about ?? '',
	facts: (c) => c.facts.map((f) => `- ${f}`).join('\n'),
	codeMap: (c) => c.codeMap.map((x) => (x.note ? `${x.path}: ${x.note}` : x.path)).join('\n'),
	glossary: (c) => c.glossary.map((t) => `${t.term}: ${t.definition}`).join('\n'),
	sections: (c) => c.sections.map((x) => `## ${x.title}\n\n${x.body}`).join('\n\n'),
	body: (c) => c.body,
	translations: () => '',
	partOf: (c) => c.partOf ?? '',
	uses: (c) => c.uses.map((x) => (x.note ? `${x.project}: ${x.note}` : x.project)).join('\n'),
	target: (c) => c.target,
	stage: (c) => c.stage ?? '',
	tasks: (c) => c.tasks.map(taskMarkdown).join('\n')
};

/** A translation reads as its file, without the front matter's bookkeeping. */
const translationText = (
	kind: Kind,
	c: EntryContent | null,
	lang: (typeof TRANSLATION_LANGS)[number]
) => {
	const t = c?.translations?.[lang];
	if (!t) return '';
	return serializeTranslation(kind, t, { slug: '', lang })
		.replace(
			/^---\n[\s\S]*?\n---\n\n?/,
			(head) =>
				head
					.split('\n')
					.filter((l) => /^(title|summary):/.test(l))
					.join('\n') + '\n\n'
		)
		.trimEnd();
};

/** The fields a diff compares: the kind's, then each translation as one field. */
function diffFields(kind: Kind, before: EntryContent | null, after: EntryContent) {
	const fields = KIND_FIELDS[kind].map((key) => ({
		key: key as string,
		label: fieldLabel(kind, key),
		text: (c: EntryContent) => asText[key](c),
		lines: LINE_FIELDS.has(key)
	}));
	if (!translatable(kind)) return fields;
	for (const lang of TRANSLATION_LANGS)
		if (before?.translations?.[lang] || after.translations?.[lang])
			fields.push({
				key: `translations.${lang}`,
				label: `${LANG_NAMES[lang].english} translation`,
				text: (c) => translationText(kind, c, lang),
				lines: true
			});
	return fields;
}

const LINE_FIELDS = new Set([
	'environment',
	'steps',
	'verify',
	'pitfalls',
	'rules',
	'examples',
	'files',
	'notes',
	'facts',
	'codeMap',
	'glossary',
	'sections',
	'body'
]);

/** Field-by-field changes, with invisible characters made visible. */
export function diffContent(
	kind: Kind,
	before: EntryContent | null,
	after: EntryContent
): FieldDiff[] {
	return diffFields(kind, before, after).map(({ key, label, text, lines }) => {
		const a = before ? text(before) : '';
		const b = text(after);
		const changed = a !== b;
		let parts: DiffPart[];
		// A new entry has nothing to compare with: show its source plainly.
		if (!changed || !before) parts = [{ value: b }];
		else if (lines) {
			parts = diffLines(
				a.endsWith('\n') || !a ? a : a + '\n',
				b.endsWith('\n') || !b ? b : b + '\n'
			);
		} else parts = diffWordsWithSpace(a, b);
		return {
			key,
			label,
			changed,
			parts: parts.map((p) => ({
				value: reveal(p.value),
				added: p.added || undefined,
				removed: p.removed || undefined
			}))
		};
	});
}

/** Which fields a revision changed, compared with the one before it. */
export function changedFields(kind: Kind, before: EntryContent | null, after: EntryContent) {
	if (!before) return new Set<string>();
	return new Set(
		diffFields(kind, before, after)
			.filter((f) => f.text(before) !== f.text(after))
			.map((f) => f.key)
	);
}
