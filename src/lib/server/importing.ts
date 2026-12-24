import * as v from 'valibot';
import {
	KIND_LABELS,
	LANG_NAMES,
	translatable,
	type EntryContent,
	type Finding,
	type Kind,
	type TranslationLang
} from '#lib/entry.ts';
import type { Entry, User } from './db/schema.ts';
import {
	ActionError,
	DEFAULT_SPACE,
	contentOf,
	getEntryBySlug,
	getSpace,
	propose,
	revisionNumbered
} from './entries.ts';
import { MessageSchema, SlugSchema, originalHash, parseContent, slugify } from './content.ts';
import { parseMemoriaMarkdown, translationInput, unusedSections } from './memoria-md.ts';
import { db } from './db/index.ts';
import { revision as revisionTable } from './db/schema.ts';
import { eq } from 'drizzle-orm';
import { LOCAL } from './local/mode.ts';

/** The most a pasted or uploaded entry may weigh, in characters. */
export const IMPORT_LIMIT = 400_000;

export interface Imported {
	kind: Kind;
	space: string;
	slug: string;
	message: string;
	/** The entry the text changes; null for a new one. */
	entry: Entry | null;
	/** The revision the text started from, when its front matter names one. */
	baseRevisionId: number | null;
	/** The revision number the front matter names, found or not. */
	revision: number | null;
	/** A space the front matter names that does not exist. */
	unknownSpace: string | null;
	/** A translation's language: the text translates the entry rather than changing it. */
	lang: TranslationLang | null;
	content: EntryContent;
	warnings: string[];
}

const list = (items: string[]) =>
	items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;

/**
 * Reads Memoria Markdown for the editor or the API. `target` is the entry being
 * edited, null for a new one, or "auto": a slug that exists makes it an edit.
 */
export function readImport(src: string, target: Entry | null | 'auto'): Imported {
	let p = parseMemoriaMarkdown(src);
	const warnings = [...p.warnings];
	const existing = target === 'auto' ? (p.slug ? getEntryBySlug(p.slug) : null) : target;
	// A translation reads as its original's kind, whatever its front matter says.
	if (p.lang && existing) p = parseMemoriaMarkdown(src, { kind: existing.kind });

	let kind: Kind;
	if (existing) {
		kind = existing.kind;
		if (p.kind && p.kind !== kind)
			warnings.push(
				`The text says it is a ${p.kind}; this entry is a ${kind}, so it was read as one.`
			);
		if (p.slug && p.slug !== existing.slug)
			warnings.push(`The text is for “${p.slug}”; it was imported into “${existing.slug}”.`);
	} else {
		kind = p.kind ?? p.inferredKind;
		if (!p.kind)
			warnings.push(
				`The front matter has no kind; the sections read as a ${KIND_LABELS[kind].one.toLowerCase()}.`
			);
		if (target === null && p.slug && getEntryBySlug(p.slug))
			warnings.push(
				`An entry already uses the slug “${p.slug}”. To change it, import this text on its edit page.`
			);
	}

	const unused = unusedSections(kind, p.content);
	if (unused.length) warnings.push(`${KIND_LABELS[kind].many} have no ${list(unused)}: left out.`);

	let space = DEFAULT_SPACE;
	if (p.space && getSpace(p.space)) space = p.space;
	else if (p.space && !existing && target !== 'auto')
		warnings.push(`There is no space “${p.space}”; choose one before submitting.`);

	let baseRevisionId: number | null = null;
	if (existing && p.revision) {
		baseRevisionId = revisionNumbered(existing.id, p.revision)?.id ?? null;
		if (!baseRevisionId && target !== 'auto')
			warnings.push(`This entry has no r${p.revision}; the editor starts from the current one.`);
	}

	return {
		kind,
		space,
		slug: existing?.slug ?? p.slug ?? '',
		message: p.message ?? '',
		entry: existing,
		baseRevisionId,
		revision: p.revision,
		unknownSpace: p.space && !existing && !getSpace(p.space) ? p.space : null,
		lang: p.lang,
		content: p.lang
			? (translationInput(p) as unknown as EntryContent)
			: (p.content as unknown as EntryContent),
		warnings
	};
}

export type Filed =
	| {
			ok: true;
			entry: Entry;
			revision: { id: number; number: number; status: string; lint: Finding[] };
			immediate: boolean;
			warnings: string[];
	  }
	| {
			ok: false;
			status: number;
			error: string;
			issues?: Record<string, string>;
			findings?: Finding[];
			warnings: string[];
	  };

/**
 * Files Memoria Markdown as a revision, for the API and MCP. A slug that exists
 * makes it an edit, which must name the revision it started from, so nobody's
 * change is overwritten unseen.
 */
export function fileMarkdown(author: User, src: string, message?: string | null): Filed {
	if (src.length > IMPORT_LIMIT)
		return {
			ok: false,
			status: 413,
			error: `An entry is limited to ${IMPORT_LIMIT} characters.`,
			warnings: []
		};
	const imp = readImport(src, 'auto');
	const no = (status: number, error: string, extra: object = {}): Filed => ({
		ok: false,
		status,
		error,
		warnings: imp.warnings,
		...extra
	});

	if (imp.lang) return fileTranslation(author, imp, message, no);
	if (imp.unknownSpace) return no(400, `There is no space “${imp.unknownSpace}”.`);
	if (imp.entry && !imp.baseRevisionId) {
		return imp.revision
			? no(409, `“${imp.entry.slug}” has no r${imp.revision}.`)
			: no(
					409,
					`“${imp.entry.slug}” already exists. To change it, start from /e/${imp.entry.slug}/source.md: its front matter says which revision you edit.`
				);
	}
	const parsed = parseContent(imp.kind, imp.content as unknown as Record<string, unknown>);
	if (!parsed.ok) return no(400, 'Some fields need attention.', { issues: parsed.issues });
	// Local mode keeps no history of its own: the commit message says why.
	const m = v.safeParse(
		MessageSchema,
		message || imp.message || (LOCAL ? 'Filed by an agent' : '')
	);
	if (!m.success)
		return no(400, 'Say what this revision does, in `message:` in the front matter.', {
			issues: { message: m.issues[0].message }
		});
	let slug: string | undefined;
	if (!imp.entry) {
		const s = v.safeParse(SlugSchema, imp.slug || slugify(parsed.content.title));
		if (!s.success) return no(400, s.issues[0].message, { issues: { slug: s.issues[0].message } });
		slug = s.output;
	}

	try {
		const { entry, revision, immediate } = propose(author, {
			content: parsed.content,
			message: m.output,
			slug,
			kind: imp.kind,
			space: imp.space,
			entrySlug: imp.entry?.slug,
			baseRevisionId: imp.entry ? imp.baseRevisionId : undefined
		});
		return { ok: true, entry, revision, immediate, warnings: imp.warnings };
	} catch (e) {
		if (e instanceof ActionError) return no(e.status, e.message, { findings: e.findings });
		throw e;
	}
}

/**
 * Files a translation: a new revision of its entry, the original unchanged.
 * `revision:` in the front matter names the revision it translates, so a
 * translation of an older text is marked as behind; without it, the
 * translation is taken to follow the current text.
 */
function fileTranslation(
	author: User,
	imp: Imported,
	message: string | null | undefined,
	no: (status: number, error: string, extra?: object) => Filed
): Filed {
	const lang = imp.lang!;
	const into = LANG_NAMES[lang].english;
	const e = imp.entry;
	if (!e) return no(404, 'A translation needs the slug of an existing entry in its front matter.');
	if (!translatable(e.kind))
		return no(400, `Only articles and datasheets are translated; “${e.slug}” is a ${e.kind}.`);
	const current = e.currentRevisionId
		? db.select().from(revisionTable).where(eq(revisionTable.id, e.currentRevisionId)).get()
		: null;
	if (!current) return no(409, `“${e.slug}” has no published revision to translate yet.`);
	const from = imp.baseRevisionId
		? db.select().from(revisionTable).where(eq(revisionTable.id, imp.baseRevisionId)).get()
		: null;
	if (imp.revision && !from) return no(409, `“${e.slug}” has no r${imp.revision}.`);
	const original = contentOf(current);
	const parsed = parseContent(e.kind, {
		...original,
		translations: {
			[lang]: {
				...imp.content,
				source: from ? originalHash(e.kind, contentOf(from)) : ''
			}
		}
	});
	if (!parsed.ok) return no(400, 'Some fields need attention.', { issues: parsed.issues });
	const m = v.safeParse(
		MessageSchema,
		message ||
			imp.message ||
			(original.translations[lang] ? `Update the ${into} translation` : `${into} translation`)
	);
	if (!m.success) return no(400, m.issues[0].message, { issues: { message: m.issues[0].message } });
	try {
		const filed = propose(author, {
			content: parsed.content,
			message: m.output,
			entrySlug: e.slug,
			baseRevisionId: current.id
		});
		return { ok: true, ...filed, warnings: imp.warnings };
	} catch (err) {
		if (err instanceof ActionError) return no(err.status, err.message, { findings: err.findings });
		throw err;
	}
}
