import { mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { user, type User } from '../db/schema.ts';
import {
	ActionError,
	DEFAULT_SPACE,
	applyLocalFiles,
	contentOf,
	getEntryBySlug,
	getRevision,
	type Proposal
} from '../entries.ts';
import { TRANSLATION_LANGS, translationText, type EntryContent, type Kind } from '#lib/entry.ts';
import { originalHash } from '../content.ts';
import { lint } from '../lint.ts';
import { serializeMemoriaMarkdown, serializeTranslation } from '../memoria-md.ts';
import { KNOWLEDGE_DIR, LOCAL } from './mode.ts';
import { fileOf, setFiles } from './files.ts';
import { listFiles, readEntries, type Problem } from './scan.ts';

let signature: string | null = null;
let checkedAt = 0;
let problems: Problem[] = [];
let warnings: Problem[] = [];

/** Files that did not load, for the library page. */
export function localProblems() {
	return problems;
}

/** Files that loaded, but that other tools cannot read. */
export function localWarnings() {
	return warnings;
}

/** The one account of a local instance: whoever runs it. */
export function localUser(): User {
	const found = db.select().from(user).where(eq(user.providerUserId, 'local')).get();
	if (found) return found;
	return db
		.insert(user)
		.values({
			provider: 'system',
			providerUserId: 'local',
			handle: 'local',
			providerHandle: 'local',
			name: 'You',
			role: 'admin'
		})
		.returning()
		.get();
}

/**
 * Brings the index up to date with the folder: after a git pull, a branch
 * switch or an edit in the IDE. Cheap when nothing changed (one stat per
 * file), and checked at most once a second unless forced.
 */
export function syncFromDisk(opts: { force?: boolean; messages?: Record<string, string> } = {}) {
	if (!LOCAL) return;
	const now = Date.now();
	if (!opts.force && now - checkedAt < 1000) return;
	checkedAt = now;
	const files = listFiles(KNOWLEDGE_DIR);
	const sig = files.map((f) => `${f.file}:${f.mtimeMs}:${f.size}`).join('\n');
	if (sig === signature && !opts.force) return;
	signature = sig;
	const read = readEntries(
		KNOWLEDGE_DIR,
		files.map((f) => f.file)
	);
	problems = read.problems;
	warnings = read.warnings;
	setFiles(read.entries.map((e) => [e.slug, e.file, e.translationFiles]));
	applyLocalFiles(localUser(), read.entries, opts.messages);
}

/** The translations of `next` whose words differ from those of `prev`. */
const changedTranslations = (next: EntryContent, prev: EntryContent | null) =>
	TRANSLATION_LANGS.filter((l) => {
		const t = next.translations?.[l];
		const before = prev?.translations?.[l];
		return t && (!before || translationText(t) !== translationText(before));
	});

/** Whether what was read back from the files holds what was written. */
const holds = (kind: Kind, read: EntryContent, wrote: EntryContent) =>
	originalHash(kind, read) === originalHash(kind, wrote) &&
	!changedTranslations(wrote, read).length;

/**
 * Saving from the editor, the API or MCP in local mode: the entry is written
 * as its Memoria Markdown file, ready to commit, and the index re-reads it.
 * A translation is written to its own file beside it, slug.fr.md.
 */
export function writeEntryFile(author: User, p: Proposal) {
	syncFromDisk({ force: true });
	const blocked = lint(p.content).filter((f) => f.severity === 'block');
	if (blocked.length)
		throw new ActionError(
			422,
			'The automated checks refused this revision. Fix what they found and submit again.',
			blocked
		);

	let slug: string;
	let before: EntryContent | null = null;
	let kind: NonNullable<Proposal['kind']>;
	let space: string;
	let file: string;
	if (p.entrySlug) {
		const e = getEntryBySlug(p.entrySlug);
		const path = e ? fileOf(e.slug) : null;
		if (!e || !path) throw new ActionError(404, 'That entry does not exist.');
		if (p.baseRevisionId !== undefined && p.baseRevisionId !== e.currentRevisionId)
			throw new ActionError(
				409,
				'The file changed while you were editing it, after a pull or an edit elsewhere. Copy your text, reload the editor, and apply your change again.'
			);
		const current = e.currentRevisionId ? getRevision(e.currentRevisionId) : null;
		before = current ? contentOf(current.revision) : null;
		if (
			before &&
			originalHash(e.kind, before) === originalHash(e.kind, p.content) &&
			!changedTranslations(p.content, before).length
		)
			throw new ActionError(409, 'Nothing changed: this content is already in the file.');
		slug = e.slug;
		kind = e.kind;
		space = current?.space.slug ?? DEFAULT_SPACE;
		file = path;
	} else {
		if (!p.slug || !p.kind) throw new ActionError(400, 'A new entry needs a type and a slug.');
		if (getEntryBySlug(p.slug))
			throw new ActionError(
				409,
				`An entry already uses the slug “${p.slug}”. Edit it, or pick another slug.`
			);
		if (problems.some((x) => x.file === `${p.slug}.md`))
			throw new ActionError(
				409,
				`${p.slug}.md already exists but does not load. Fix or remove it first.`
			);
		slug = p.slug;
		kind = p.kind;
		space = p.space || DEFAULT_SPACE;
		file = `${slug}.md`;
	}

	const write = (name: string, md: string) => {
		const target = join(KNOWLEDGE_DIR, name);
		mkdirSync(dirname(target), { recursive: true });
		// Write beside it, then rename: a reader never sees half a file.
		const tmp = join(dirname(target), `.${slug}.${process.pid}.tmp`);
		writeFileSync(tmp, md);
		renameSync(tmp, target);
	};
	const written = [file];
	if (!before || originalHash(kind, before) !== originalHash(kind, p.content))
		write(file, serializeMemoriaMarkdown(kind, p.content, { slug, space }));
	else written.pop();
	for (const lang of changedTranslations(p.content, before)) {
		const name = fileOf(slug, lang) ?? file.replace(/\.md$/, `.${lang}.md`);
		write(name, serializeTranslation(kind, p.content.translations[lang]!, { slug, lang }));
		written.push(name);
	}

	syncFromDisk({ force: true, messages: { [file]: p.message } });
	const e = getEntryBySlug(slug);
	const found = e?.currentRevisionId ? getRevision(e.currentRevisionId) : null;
	if (!e || !found || !holds(kind, contentOf(found.revision), p.content)) {
		const problem = problems.find((x) => written.includes(x.file));
		throw new ActionError(
			500,
			problem
				? `${problem.file} was written but does not load: ${problem.message}`
				: `${written.join(' and ')} ${written.length > 1 ? 'were' : 'was'} written but could not be read back.`
		);
	}
	return { entry: e, revision: found.revision, immediate: true };
}
