import type { EntryContent } from '#lib/entry.ts';
import type { User } from './db/schema.ts';
import { WIKILINK, hashContent, parseContent } from './content.ts';
import { isAdmin } from './auth.ts';
import { applySync, ensureSyncUser, getSpace, syncUserOf, type LocalFile } from './entries.ts';
import { lint } from './lint.ts';
import { isEntryFile, parseEntryFiles, type Problem } from './local/scan.ts';
import { readTar } from './tar.ts';

/**
 * On an instance, slugs are shared by every project: a repository's
 * "authentication" becomes "memoria-authentication" in the space "memoria".
 */
export const instanceSlug = (slug: string, space: string) =>
	slug === space || slug.startsWith(`${space}-`) ? slug : `${space}-${slug}`;

/** [[links]] between the synced entries follow them to their instance slugs. */
export function relink(c: EntryContent, map: Map<string, string>): EntryContent {
	const fix = (s: string) =>
		s.replace(WIKILINK, (all, slug: string, label?: string) => {
			const to = map.get(slug);
			return to ? `[[${to}${label ? `|${label}` : ''}]]` : all;
		});
	return {
		...c,
		summary: fix(c.summary),
		trigger: fix(c.trigger),
		steps: fix(c.steps),
		verify: fix(c.verify),
		examples: fix(c.examples),
		notes: fix(c.notes),
		rules: c.rules.map((r) => ({ ...r, text: fix(r.text) })),
		pitfalls: c.pitfalls.map((p) => ({ ...p, cause: fix(p.cause), fix: fix(p.fix) })),
		facts: c.facts.map(fix),
		glossary: c.glossary.map((t) => ({ ...t, definition: fix(t.definition) })),
		sections: c.sections.map((x) => ({ ...x, body: fix(x.body) })),
		body: fix(c.body),
		// A project named in the same folder follows it too.
		partOf: c.partOf ? (map.get(c.partOf) ?? c.partOf) : null,
		uses: c.uses.map((x) => ({ ...x, project: map.get(x.project) ?? x.project })),
		tasks: c.tasks.map((t) => ({
			...t,
			text: fix(t.text),
			details: fix(t.details),
			project: t.project ? (map.get(t.project) ?? t.project) : null
		})),
		translations: Object.fromEntries(
			Object.entries(c.translations).map(([lang, t]) => [
				lang,
				{
					...t,
					summary: fix(t.summary),
					body: fix(t.body),
					facts: t.facts.map(fix),
					glossary: t.glossary.map((x) => ({ ...x, definition: fix(x.definition) })),
					sections: t.sections.map((x) => ({ ...x, body: fix(x.body) }))
				}
			])
		)
	};
}

export type SyncResult =
	| { ok: false; status: number; error: string }
	| {
			ok: true;
			space: string;
			created: string[];
			updated: string[];
			unchanged: number;
			missing: string[];
			problems: Problem[];
			/** Files that were applied, with something to put right. */
			warnings: Problem[];
	  };

/**
 * Applies a repository's .memoria/ folder, sent as a tar archive, to one space.
 * The space's sync token may send it, and so may an admin: admins can already
 * approve anything. Either way the revisions are the space's sync account's.
 */
export function syncFromArchive(
	caller: User,
	spaceSlug: string,
	archive: Uint8Array,
	info: { commit?: string; source?: string }
): SyncResult {
	const sp = getSpace(spaceSlug);
	if (!sp) return { ok: false, status: 404, error: `There is no space “${spaceSlug}”.` };
	const own = syncUserOf(sp.id);
	if (own?.id !== caller.id && !isAdmin(caller))
		return {
			ok: false,
			status: 403,
			error: `This token cannot sync ${sp.name}: send the space's sync token (Admin, Spaces) or an admin's token.`
		};
	const syncer = own ?? ensureSyncUser(sp);

	let files;
	try {
		files = readTar(archive)
			.filter((f) => isEntryFile(f.path))
			.map((f) => ({ file: f.path, src: f.data.toString('utf8') }));
	} catch (e) {
		return { ok: false, status: 400, error: `The archive could not be read: ${String(e)}` };
	}
	const { entries, problems, warnings } = parseEntryFiles(files);

	const map = new Map(entries.map((e) => [e.slug, instanceSlug(e.slug, sp.slug)]));
	// The repository's project datasheet, if it has one, owns the other entries.
	const projects = entries.filter((e) => e.kind === 'datasheet' && e.content.about === 'project');
	const owner = projects.length === 1 ? map.get(projects[0].slug)! : null;

	const ready: LocalFile[] = [];
	for (const e of entries) {
		const slug = map.get(e.slug)!;
		if (slug.length > 64) {
			problems.push({
				file: e.file,
				message: `“${slug}” is longer than 64 characters.`,
				details: []
			});
			continue;
		}
		const linked = relink(e.content, map);
		const project = e.content.project
			? (map.get(e.content.project) ?? e.content.project)
			: slug === owner
				? null
				: owner;
		const parsed = parseContent(e.kind, { ...linked, project });
		if (!parsed.ok) {
			problems.push({
				file: e.file,
				message: 'Some fields need attention once its links are renamed.',
				details: Object.entries(parsed.issues).map(([k, m]) => `${k}: ${m}`)
			});
			continue;
		}
		ready.push({
			file: e.file,
			slug,
			kind: e.kind,
			space: sp.slug,
			content: parsed.content,
			hash: hashContent(e.kind, parsed.content),
			findings: lint(parsed.content)
		});
	}

	const from = [info.source, info.commit && `@${info.commit.slice(0, 12)}`]
		.filter(Boolean)
		.join('');
	const result = applySync(syncer, sp, ready, `Synced from ${from || 'the repository'}.`);
	return {
		ok: true,
		space: sp.slug,
		...result,
		problems: [...problems, ...result.problems],
		warnings
	};
}
