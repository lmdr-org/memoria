import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { entry, review, revision, user, type User } from '../db/schema.ts';
import { getEntryBySlug, getSpace, propose, reviewRevision, saveSpace } from '../entries.ts';
import { parseEntryFiles } from '../local/scan.ts';
import { parseContent } from '../content.ts';
import { parseMemoriaMarkdown } from '../memoria-md.ts';
import { starterEntries } from '../seed/index.ts';
import { saveSettings } from '../settings.ts';

// Saltmarsh Ferries does not exist. Its people, its projects and its rules were
// written for this demonstration, to be read in a minute and to be useful: an
// agent that reads them builds something else than one that does not.

const glob = (files: unknown) =>
	Object.entries(files as Record<string, string>)
		.sort()
		.map(([path, src]) => ({ file: path.replace(/^.*\//, ''), src }));

const ENTRIES = glob(
	import.meta.glob('./entries/*.md', { query: '?raw', import: 'default', eager: true })
);
const PENDING = glob(
	import.meta.glob('./pending/*.md', { query: '?raw', import: 'default', eager: true })
);

const PEOPLE = {
	mara: { name: 'Mara Quill', role: 'admin' },
	tomas: { name: 'Tomas Reed', role: 'member' },
	ines: { name: 'Ines Sandoval', role: 'member' },
	devon: { name: 'Devon Achterberg', role: 'member' },
	priya: { name: 'Priya Raman', role: 'member' }
} as const;
type Handle = keyof typeof PEOPLE;

const SPACES: { slug: string; name: string; description: string; owners: Handle[] }[] = [
	{ slug: 'general', name: 'General', description: 'What everyone follows.', owners: ['mara'] },
	{
		slug: 'backend',
		name: 'Backend',
		description: 'The booking API, its database and its libraries.',
		owners: ['tomas']
	},
	{
		slug: 'infra',
		name: 'Infrastructure',
		description: 'The cluster, the pipeline and the piers.',
		owners: ['ines']
	},
	{
		slug: 'crew',
		name: 'Crew apps',
		description: 'What the crews hold at the gangway.',
		owners: ['devon']
	}
];

const DAY = 24 * 60 * 60 * 1000;

/** Moves a revision and its approval into the past, so the library has a history. */
function backdate(revisionId: number, daysAgo: number) {
	const filed = new Date(Date.now() - daysAgo * DAY);
	const decided = new Date(filed.getTime() + 5 * 60 * 60 * 1000);
	const r = db.select().from(revision).where(eq(revision.id, revisionId)).get()!;
	db.update(revision)
		.set({
			createdAt: filed,
			publishedAt: r.publishedAt && decided,
			reviewedAt: r.reviewedAt && decided
		})
		.where(eq(revision.id, revisionId))
		.run();
	db.update(review).set({ createdAt: decided }).where(eq(review.revisionId, revisionId)).run();
	db.update(entry).set({ createdAt: filed }).where(eq(entry.id, r.entryId)).run();
}

export function seedDemo() {
	saveSettings({
		setupDone: true,
		name: 'Saltmarsh Ferries',
		description:
			'The rules, the projects and the solved problems of an invented ferry company, for its people and their agents.',
		visibility: 'public',
		join: 'invite',
		localAccounts: false
	});
	const people = Object.fromEntries(
		Object.entries(PEOPLE).map(([handle, p]) => [
			handle,
			db
				.insert(user)
				.values({
					provider: 'local',
					providerUserId: handle,
					handle,
					providerHandle: handle,
					...p,
					createdAt: new Date(Date.now() - 200 * DAY)
				})
				.returning()
				.get()
		])
	) as Record<Handle, User>;
	for (const s of SPACES) {
		saveSpace(people.mara, { ...s, id: getSpace(s.slug)?.id });
	}

	const owner = (space: string) => SPACES.find((s) => s.slug === space)?.owners[0] ?? 'mara';
	// Someone else always approves: the owner of the space, or Mara for the owner's own.
	const author = (space: string, i: number): Handle => {
		const others = (Object.keys(PEOPLE) as Handle[]).filter((h) => h !== owner(space));
		return others[i % others.length];
	};

	const { entries, problems } = parseEntryFiles(ENTRIES);
	for (const p of problems) console.error(`[demo] ${p.file}: ${p.message}`, p.details);
	const all = [
		...starterEntries().map((s) => ({ ...s, space: 'general' })),
		...entries.map((e) => ({ slug: e.slug, kind: e.kind, space: e.space, content: e.content }))
	];
	all.forEach(({ slug, kind, space, content }, i) => {
		const { revision: r } = propose(people[author(space, i)], {
			slug,
			kind,
			space,
			content,
			message: 'First version, from what we already do.'
		});
		reviewRevision(people[owner(space)], r.id, 'approve', '');
		backdate(r.id, 4 + (all.length - i) * 6);
	});

	// Two changes wait: an edit of a standard, and a recipe the automated checks flag.
	const by: Record<string, Handle> = { 'http-api-conventions': 'devon' };
	for (const { file, src } of PENDING) {
		const p = parseMemoriaMarkdown(src);
		const parsed = parseContent(p.inferredKind, p.content);
		if (!p.slug || !parsed.ok) {
			console.error(`[demo] pending/${file} is invalid:`, parsed.ok ? 'no slug' : parsed.issues);
			continue;
		}
		const edits = getEntryBySlug(p.slug);
		const { revision: r } = propose(people[by[p.slug] ?? 'priya'], {
			...(edits
				? { entrySlug: p.slug }
				: { slug: p.slug, kind: p.inferredKind, space: p.space ?? undefined }),
			content: parsed.content,
			message: p.message ?? 'Proposed.'
		});
		backdate(r.id, 2);
	}
}
