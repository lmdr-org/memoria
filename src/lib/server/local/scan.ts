import { readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, join, relative, sep } from 'node:path';
import {
	LANG_NAMES,
	SLUG_PATTERN,
	isTranslationLang,
	translatable,
	type EntryContent,
	type Finding,
	type Kind,
	type TranslationLang
} from '#lib/entry.ts';
import { parseMemoriaMarkdown, translationInput } from '../memoria-md.ts';
import { hashContent, parseContent } from '../content.ts';
import { lint } from '../lint.ts';
import { yamlIssues } from '../front-matter.ts';

/** One entry file that loaded: valid, and not refused by the automated checks. */
export interface FileEntry {
	/** Path inside the folder, with forward slashes. */
	file: string;
	slug: string;
	kind: Kind;
	space: string;
	content: EntryContent;
	hash: string;
	findings: Finding[];
	/** The files its translations were read from: slug.fr.md beside it. */
	translationFiles: Partial<Record<TranslationLang, string>>;
}

/** A file that did not load, and why: nobody is served it. Or, as a warning, one that did. */
export interface Problem {
	file: string;
	message: string;
	details: string[];
}

export interface FileStat {
	file: string;
	mtimeMs: number;
	size: number;
}

/** Files that are not entries: the folder's own documentation. */
const NOT_ENTRIES = new Set(['readme.md', 'contributing.md']);

/** Whether a path inside the folder is an entry file. */
export function isEntryFile(path: string) {
	const parts = path.split('/');
	const name = parts.at(-1) ?? '';
	return (
		name.endsWith('.md') &&
		!NOT_ENTRIES.has(name.toLowerCase()) &&
		!parts.some((p) => p.startsWith('.') || p === 'node_modules')
	);
}

/** Every .md file under the folder, skipping dot folders and node_modules. */
export function listFiles(dir: string): FileStat[] {
	const out: FileStat[] = [];
	const walk = (at: string) => {
		let names: string[];
		try {
			names = readdirSync(at);
		} catch {
			return; // The folder does not exist yet: no entries.
		}
		for (const name of names.sort()) {
			if (name.startsWith('.') || name === 'node_modules') continue;
			const path = join(at, name);
			const st = statSync(path, { throwIfNoEntry: false });
			if (!st) continue;
			if (st.isDirectory()) walk(path);
			else if (st.isFile() && name.endsWith('.md') && !NOT_ENTRIES.has(name.toLowerCase())) {
				out.push({
					file: relative(dir, path).split(sep).join('/'),
					mtimeMs: st.mtimeMs,
					size: st.size
				});
			}
		}
	};
	walk(dir);
	return out;
}

/**
 * Reads, validates and checks every file. A file that fails becomes a problem
 * rather than an entry, so a broken or suspicious file never reaches agents.
 */
export function readEntries(dir: string, files: string[]) {
	const read: { file: string; src: string }[] = [];
	const problems: Problem[] = [];
	for (const file of files) {
		try {
			read.push({ file, src: readFileSync(join(dir, file), 'utf8') });
		} catch (e) {
			problems.push({ file, message: 'The file could not be read.', details: [String(e)] });
		}
	}
	const parsed = parseEntryFiles(read);
	return { ...parsed, problems: [...problems, ...parsed.problems] };
}

/** Checks entry files already read: from a folder, or from an archive a CI job sent. */
export function parseEntryFiles(files: { file: string; src: string }[]) {
	const entries: FileEntry[] = [];
	const problems: Problem[] = [];
	const warnings: Problem[] = [];
	const bySlug = new Map<string, string>();
	const translations: { file: string; src: string; lang: TranslationLang; slug: string }[] = [];

	for (const { file, src } of files) {
		const details = yamlIssues(src);
		if (details.length)
			warnings.push({ file, message: 'Its front matter is not valid YAML.', details });
		const p = parseMemoriaMarkdown(src);
		// A translation is slug.fr.md, or says `lang: fr`; it joins its original below.
		const named = /^(.+)\.([a-z]{2})\.md$/i.exec(basename(file));
		const lang = p.lang ?? (named && isTranslationLang(named[2]) ? named[2] : null);
		if (lang) {
			const slug = p.slug ?? (named ? named[1] : basename(file, '.md')).toLowerCase();
			translations.push({ file, src, lang, slug });
			continue;
		}
		const slug = p.slug ?? basename(file, '.md').toLowerCase();
		if (!SLUG_PATTERN.test(slug) || slug.length > 64) {
			problems.push({
				file,
				message: `“${slug}” is not a slug: lowercase words joined by dashes. Rename the file or set slug: in its front matter.`,
				details: []
			});
			continue;
		}
		const taken = bySlug.get(slug);
		if (taken) {
			problems.push({ file, message: `${taken} already uses the slug “${slug}”.`, details: [] });
			continue;
		}
		const space = p.space ?? 'general';
		if (!SLUG_PATTERN.test(space)) {
			problems.push({
				file,
				message: `The space “${space}” is not lowercase words joined by dashes.`,
				details: []
			});
			continue;
		}
		const kind = p.kind ?? p.inferredKind;
		const parsed = parseContent(kind, p.content);
		if (!parsed.ok) {
			problems.push({
				file,
				message: 'Some fields need attention.',
				details: Object.entries(parsed.issues).map(([k, m]) => `${k}: ${m}`)
			});
			continue;
		}
		const findings = lint(parsed.content);
		const blocked = findings.filter((f) => f.severity === 'block');
		if (blocked.length) {
			problems.push({
				file,
				message: 'The automated checks refused this file.',
				details: blocked.map((f) => `${f.field}: ${f.message}`)
			});
			continue;
		}
		bySlug.set(slug, file);
		entries.push({
			file,
			slug,
			kind,
			space,
			content: parsed.content,
			hash: hashContent(kind, parsed.content),
			findings,
			translationFiles: {}
		});
	}

	for (const t of translations) {
		const e = entries.find((x) => x.slug === t.slug);
		const into = LANG_NAMES[t.lang].english;
		if (!e) {
			problems.push({
				file: t.file,
				message: `No entry “${t.slug}” loaded to translate into ${into}. Name the file after its original (${t.slug}.${t.lang}.md), or set slug: to the original’s slug.`,
				details: []
			});
			continue;
		}
		if (!translatable(e.kind)) {
			problems.push({
				file: t.file,
				message: `Only articles and datasheets are translated; “${t.slug}” is a ${e.kind}.`,
				details: []
			});
			continue;
		}
		const taken = e.translationFiles[t.lang];
		if (taken) {
			problems.push({
				file: t.file,
				message: `${taken} already translates “${t.slug}” into ${into}.`,
				details: []
			});
			continue;
		}
		const p = parseMemoriaMarkdown(t.src, { kind: e.kind });
		const parsed = parseContent(e.kind, {
			...e.content,
			translations: { [t.lang]: translationInput(p) }
		});
		if (!parsed.ok) {
			problems.push({
				file: t.file,
				message: 'Some fields of the translation need attention.',
				details: Object.entries(parsed.issues).map(
					([k, m]) => `${k.replace(/^[a-z]{2}\./, '')}: ${m}`
				)
			});
			continue;
		}
		const findings = lint(parsed.content);
		const blocked = findings.filter(
			(f) => f.severity === 'block' && f.field.startsWith(`${t.lang}.`)
		);
		if (blocked.length) {
			problems.push({
				file: t.file,
				message: 'The automated checks refused this file.',
				details: blocked.map((f) => `${f.field.slice(3)}: ${f.message}`)
			});
			continue;
		}
		e.content = {
			...e.content,
			translations: { ...e.content.translations, ...parsed.content.translations }
		};
		e.translationFiles[t.lang] = t.file;
		e.findings = lint(e.content);
		e.hash = hashContent(e.kind, e.content);
	}
	return { entries, problems, warnings };
}
