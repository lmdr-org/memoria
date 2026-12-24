import { error, fail, redirect } from '@sveltejs/kit';
import * as v from 'valibot';
import { ActionError, contentOf, getEntryPage, listEntries, propose } from '#lib/server/entries.ts';
import { MessageSchema, originalHash, parseContent } from '#lib/server/content.ts';
import { lint } from '#lib/server/lint.ts';
import { LOCAL } from '#lib/server/local/mode.ts';
import { getSettings } from '#lib/server/settings.ts';
import {
	LANG_NAMES,
	isTranslationLang,
	translatable,
	type EntryContent,
	type Finding,
	type TranslationLang
} from '#lib/entry.ts';
import type { Actions, PageServerLoad } from './$types';

/** What the translation form shows and sends: raw strings, as typed. */
interface TranslationValues {
	base: string;
	title: string;
	summary: string;
	body: string;
	/** One per line. */
	facts: string;
	codeMap: { path: string; note: string }[];
	glossary: { term: string; definition: string }[];
	sections: { title: string; body: string }[];
	message: string;
}

const langOf = (raw: string): TranslationLang => {
	if (!isTranslationLang(raw)) error(404, 'Entries are translated into French.');
	return raw;
};

/** The entry, and the revision a translation starts from: your own in review, else the current one. */
function startFrom(slug: string, userId: number | undefined) {
	const found = getEntryPage(slug);
	if (!found) error(404, 'No entry uses this slug.');
	if (!translatable(found.entry.kind)) error(404, 'Only articles and datasheets are translated.');
	const own = userId
		? found.history.find((h) => h.status === 'pending' && h.author.id === userId)
		: undefined;
	return { found, own, base: own ?? found.current ?? found.revision };
}

/**
 * The form lines up with the original: a row per path, term and section.
 * What is not translated yet starts as the English text, to be written over.
 */
function valuesFor(c: EntryContent, lang: TranslationLang, base: number): TranslationValues {
	const t = c.translations[lang];
	const notes = new Map(t?.codeMap.map((x) => [x.path, x.note]));
	return {
		base: String(base),
		title: t?.title ?? c.title,
		summary: t?.summary ?? c.summary,
		body: t?.body || c.body,
		facts: (t?.facts.length ? t.facts : c.facts).join('\n'),
		codeMap: c.codeMap.map((x) => ({ path: x.path, note: notes.get(x.path) ?? x.note })),
		glossary: c.glossary.map((x, i) => t?.glossary[i] ?? { ...x }),
		sections: c.sections.map((x, i) => t?.sections[i] ?? { ...x }),
		message: t
			? `Update the ${LANG_NAMES[lang].english} translation`
			: `${LANG_NAMES[lang].english} translation`
	};
}

function readValues(form: FormData): TranslationValues {
	const s = (key: string) => {
		const x = form.get(key);
		return typeof x === 'string' ? x.replace(/\r\n?/g, '\n') : '';
	};
	const rows = <T>(make: (i: number) => T | null) => {
		const out: T[] = [];
		for (let i = 0; i < 80; i++) {
			const row = make(i);
			if (row) out.push(row);
		}
		return out;
	};
	return {
		base: s('base'),
		title: s('title'),
		summary: s('summary'),
		body: s('body'),
		facts: s('facts'),
		codeMap: rows((i) =>
			form.has(`code.${i}.path`) ? { path: s(`code.${i}.path`), note: s(`code.${i}.note`) } : null
		),
		glossary: rows((i) =>
			form.has(`term.${i}.term`)
				? { term: s(`term.${i}.term`), definition: s(`term.${i}.definition`) }
				: null
		),
		sections: rows((i) =>
			form.has(`sec.${i}.title`) ? { title: s(`sec.${i}.title`), body: s(`sec.${i}.body`) } : null
		),
		message: s('message')
	};
}

export const load: PageServerLoad = ({ params, locals }) => {
	const lang = langOf(params.lang);
	const { found, own, base } = startFrom(params.slug, locals.user?.id);
	const c = contentOf(base);
	const t = c.translations[lang];
	return {
		signedIn: !!locals.user,
		slug: found.entry.slug,
		kind: found.entry.kind,
		lang,
		base: { number: base.number, own: !!own },
		exists: !!t,
		behind: !!t && t.source !== originalHash(found.entry.kind, c),
		original: {
			title: c.title,
			summary: c.summary,
			body: c.body,
			facts: c.facts,
			glossary: c.glossary,
			sections: c.sections
		},
		initial: valuesFor(c, lang, base.id),
		immediate: getSettings().recipePublishing === 'immediate',
		// Every entry people can see, for completing [[links]] in an article.
		linkables: listEntries().map((e) => ({ slug: e.slug, title: e.title }))
	};
};

export const actions = {
	default: async ({ request, locals, params }) => {
		const lang = langOf(params.lang);
		if (!locals.user)
			redirect(303, `/login?next=${encodeURIComponent(`/e/${params.slug}/translate/${lang}`)}`);
		const values = readValues(await request.formData());
		const { found } = startFrom(params.slug, locals.user.id);
		const e = found.entry;
		const base = found.history.find((h) => String(h.id) === values.base);
		const no = (
			status: number,
			error: string,
			issues: Record<string, string> = {},
			findings: Finding[] = []
		) => fail(status, { values, issues, findings, error });
		if (!base)
			return no(409, 'The revision this translation started from is gone. Reload the page.');

		const original = contentOf(base);
		// What still reads as the English is not translated yet: it is left out,
		// so people get the original, and its changes, until someone translates it.
		const flat = (x: unknown) => JSON.stringify(x).replace(/(\\n|\s)+/g, ' ');
		const same = <T>(a: T[], b: T[]) => flat(a) === flat(b);
		const facts = values.facts
			.split('\n')
			.map((l) => l.replace(/^\s*[-*•]\s+/, '').trim())
			.filter(Boolean);
		const glossary = values.glossary.filter((x) => x.term.trim() || x.definition.trim());
		const sections = values.sections.filter((x) => x.title.trim() || x.body.trim());
		const english = new Map(original.codeMap.map((x) => [x.path, x.note]));
		const parsed = parseContent(e.kind, {
			...original,
			translations: {
				[lang]: {
					title: values.title,
					summary: values.summary,
					body: values.body.trim() === original.body.trim() ? '' : values.body,
					facts: same(facts, original.facts) ? [] : facts,
					codeMap: values.codeMap.filter((x) => x.note.trim() !== english.get(x.path)?.trim()),
					glossary: same(glossary, original.glossary) ? [] : glossary,
					sections: same(sections, original.sections) ? [] : sections,
					// Whoever saves it had this original in front of them.
					source: originalHash(e.kind, original)
				}
			}
		});
		const issues: Record<string, string> = {};
		if (!parsed.ok)
			for (const [k, m] of Object.entries(parsed.issues))
				issues[k.startsWith(`${lang}.`) ? k.slice(lang.length + 1) : 'form'] ??= m;
		const m = v.safeParse(
			MessageSchema,
			LOCAL ? values.message || 'Saved from the editor' : values.message
		);
		if (!m.success) issues.message = m.issues[0].message;
		const message = m.success ? m.output : '';
		if (!parsed.ok || Object.keys(issues).length)
			return no(
				400,
				issues.form
					? `The English text of r${base.number} does not pass the checks any more: ${issues.form}`
					: 'Some fields need attention.',
				issues
			);

		try {
			const { revision, immediate } = propose(locals.user, {
				content: parsed.content,
				message,
				entrySlug: e.slug,
				baseRevisionId: base.id
			});
			if (LOCAL) redirect(303, `/e/${e.slug}?lang=${lang}&saved=${lang}`);
			redirect(303, `/r/${revision.id}?filed=${immediate ? 'live' : 'review'}`);
		} catch (err) {
			if (err instanceof ActionError)
				return no(
					err.status,
					err.message,
					{},
					err.findings.length ? err.findings : lint(parsed.content)
				);
			throw err;
		}
	}
} satisfies Actions;
