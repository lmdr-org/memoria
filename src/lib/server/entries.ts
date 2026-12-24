import type { Statement } from 'better-sqlite3';
import {
	and,
	asc,
	count,
	countDistinct,
	desc,
	eq,
	inArray,
	isNotNull,
	isNull,
	lt,
	max,
	ne,
	or
} from 'drizzle-orm';
import { db, sqlite } from './db/index.ts';
import {
	apiToken,
	entry,
	link,
	report,
	review,
	revision,
	space,
	spaceOwner,
	user,
	type Entry,
	type Revision,
	type Space,
	type User
} from './db/schema.ts';
import {
	countTokens,
	hashContent,
	linkedSlugs,
	onlyTicks,
	numberTasks,
	parseContent,
	progress,
	taskLine,
	searchBody,
	settleTranslations,
	standardDigest,
	toMarkdown,
	toSkillMd,
	type Provenance
} from './content.ts';
import { lint } from './lint.ts';
import { okfBundle, type Verification } from './okf.ts';
import type { GraphProject, ProjectGraphInput } from '#lib/graph.ts';
import { isAdmin, isReviewer } from './auth.ts';
import { getSettings } from './settings.ts';
import { LOCAL, localConfig } from './local/mode.ts';
import { fileOf } from './local/files.ts';
import { writeEntryFile } from './local/sync.ts';
import {
	TRANSLATION_LANGS,
	cap,
	isOpenStage,
	reviewedByReviewers,
	translatable,
	type EntryContent,
	type Finding,
	type Kind,
	type Lang,
	type Stage,
	type StateName,
	type Task,
	type TranslationLang
} from '#lib/entry.ts';

export class ActionError extends Error {
	constructor(
		public status: number,
		message: string,
		public findings: Finding[] = []
	) {
		super(message);
	}
}

export function contentOf(r: Revision): EntryContent {
	return {
		title: r.title,
		summary: r.summary,
		environment: r.environment,
		trigger: r.trigger,
		steps: r.steps,
		verify: r.verify,
		pitfalls: r.pitfalls,
		rules: r.rules,
		examples: r.examples,
		files: r.files,
		notes: r.notes,
		tags: r.tags,
		verifiedOn: r.verifiedOn,
		project: r.project,
		about: r.about,
		facts: r.facts,
		codeMap: r.codeMap,
		glossary: r.glossary,
		sections: r.sections,
		body: r.body,
		translations: r.translations ?? {},
		partOf: r.partOf ?? null,
		uses: r.uses ?? [],
		target: r.target ?? '',
		stage: r.stage ?? null,
		tasks: r.tasks ?? []
	};
}

/** The title and summary people read in a language, and the language they are in. */
export function shownIn(
	kind: Kind,
	r: Pick<Revision, 'title' | 'summary' | 'translations'>,
	lang: Lang
) {
	const t = lang !== 'en' && translatable(kind) ? r.translations?.[lang] : undefined;
	return t
		? { title: t.title, summary: t.summary, lang }
		: { title: r.title, summary: r.summary, lang: 'en' as Lang };
}

/** The languages a revision can be read in besides English. */
export const translatedInto = (kind: Kind, r: Pick<Revision, 'translations'>) =>
	translatable(kind) ? TRANSLATION_LANGS.filter((l) => r.translations?.[l]) : [];

const userBrief = {
	id: user.id,
	handle: user.handle,
	name: user.name,
	role: user.role,
	provider: user.provider
};
export type UserBrief = {
	id: number;
	handle: string;
	name: string | null;
	role: User['role'];
	provider: User['provider'];
};

/** Local mode has no review queue: decisions happen in git. */
function notInLocalMode() {
	if (LOCAL)
		throw new ActionError(
			409,
			'In local mode, review happens in git: in the merge or pull request that changes the file.'
		);
}

/** Where an entry's file sits in the repository, in local mode: .memoria/slug.md. */
export function localPath(slug: string, lang?: TranslationLang) {
	const file = LOCAL ? fileOf(slug, lang) : null;
	return file ? `${localConfig().dir}/${file}` : null;
}

const revisionById = (id: number | null | undefined) =>
	id ? (db.select().from(revision).where(eq(revision.id, id)).get() ?? null) : null;

/* ------------------------------------------------------------------ spaces */

export const DEFAULT_SPACE = 'general';

export function ensureDefaultSpace() {
	const found = db.select().from(space).where(eq(space.slug, DEFAULT_SPACE)).get();
	if (found) return found;
	return db
		.insert(space)
		.values({
			slug: DEFAULT_SPACE,
			name: 'General',
			description: 'Everything that is not specific to one team.'
		})
		.returning()
		.get();
}

export function listSpaces() {
	const rows = db.select().from(space).orderBy(asc(space.name)).all();
	const counts = new Map(
		db
			.select({ spaceId: entry.spaceId, n: count() })
			.from(entry)
			.groupBy(entry.spaceId)
			.all()
			.map((r) => [r.spaceId, r.n])
	);
	return rows.map((s) => ({ ...s, entries: counts.get(s.id) ?? 0, owners: ownersOf(s.id) }));
}

export function getSpace(slug: string) {
	return db.select().from(space).where(eq(space.slug, slug)).get() ?? null;
}

export function ownersOf(spaceId: number): UserBrief[] {
	return db
		.select(userBrief)
		.from(spaceOwner)
		.innerJoin(user, eq(spaceOwner.userId, user.id))
		.where(eq(spaceOwner.spaceId, spaceId))
		.orderBy(asc(user.handle))
		.all();
}

export function ownedSpaces(userId: number) {
	return db
		.select({ slug: space.slug, name: space.name })
		.from(spaceOwner)
		.innerJoin(space, eq(spaceOwner.spaceId, space.id))
		.where(eq(spaceOwner.userId, userId))
		.all();
}

const isOwner = (userId: number, spaceId: number) =>
	!!db
		.select({ s: spaceOwner.spaceId })
		.from(spaceOwner)
		.where(and(eq(spaceOwner.spaceId, spaceId), eq(spaceOwner.userId, userId)))
		.get();

export function saveSpace(
	actor: User,
	input: { id?: number; slug: string; name: string; description: string; owners: string[] }
) {
	if (!isAdmin(actor)) throw new ActionError(403, 'Only admins manage spaces.');
	const slug = input.slug.trim().toLowerCase();
	if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 40) {
		throw new ActionError(
			400,
			'A space slug is lowercase words joined by dashes, up to 40 characters.'
		);
	}
	const name = input.name.trim().slice(0, 60);
	if (name.length < 2) throw new ActionError(400, 'Name the space.');
	const clash = db.select({ id: space.id }).from(space).where(eq(space.slug, slug)).get();
	if (clash && clash.id !== input.id)
		throw new ActionError(409, `A space already uses the slug “${slug}”.`);
	if (input.id) {
		const before = db.select().from(space).where(eq(space.id, input.id)).get();
		if (before?.slug === DEFAULT_SPACE && slug !== DEFAULT_SPACE) {
			throw new ActionError(400, 'The General space keeps its slug.');
		}
	}

	const handles = [
		...new Set(input.owners.map((h) => h.trim().replace(/^@/, '').toLowerCase()).filter(Boolean))
	];
	const people = handles.length
		? db.select().from(user).where(inArray(user.handle, handles)).all()
		: [];
	const unknown = handles.filter((h) => !people.some((p) => p.handle === h));
	if (unknown.length) {
		throw new ActionError(400, `No account named ${unknown.map((h) => '@' + h).join(', ')}.`);
	}

	const description = input.description.trim().slice(0, 280);
	return db.transaction((tx) => {
		const s = input.id
			? tx
					.update(space)
					.set({ slug, name, description })
					.where(eq(space.id, input.id))
					.returning()
					.get()
			: tx.insert(space).values({ slug, name, description }).returning().get();
		tx.delete(spaceOwner).where(eq(spaceOwner.spaceId, s.id)).run();
		for (const p of people) tx.insert(spaceOwner).values({ spaceId: s.id, userId: p.id }).run();
		return s;
	});
}

export function deleteSpace(actor: User, id: number) {
	if (!isAdmin(actor)) throw new ActionError(403, 'Only admins manage spaces.');
	const s = db.select().from(space).where(eq(space.id, id)).get();
	if (!s) throw new ActionError(404, 'No such space.');
	if (s.slug === DEFAULT_SPACE) throw new ActionError(400, 'The General space cannot be deleted.');
	const n = db.select({ n: count() }).from(entry).where(eq(entry.spaceId, id)).get()!.n;
	if (n) throw new ActionError(409, `Move its ${n} entries to another space first.`);
	db.delete(space).where(eq(space.id, id)).run();
}

/* -------------------------------------------------------------- authority */

export const quorumFor = (kind: Kind) =>
	reviewedByReviewers(kind) ? getSettings().recipeQuorum : getSettings().standardQuorum;

/**
 * Standards and skills are approved by the owners of their space; recipes by
 * reviewers. Admins and space owners can always approve. Not one's own work,
 * except as mayReviewOwn allows.
 */
export function canApprove(
	u: Pick<User, 'id' | 'role' | 'bannedAt'> | null | undefined,
	e: Pick<Entry, 'kind' | 'spaceId'>
) {
	if (!u || u.bannedAt) return false;
	if (isAdmin(u) || isOwner(u.id, e.spaceId)) return true;
	return reviewedByReviewers(e.kind) && isReviewer(u);
}

/** Whether another person could approve this author's revision of an entry. */
function someoneElseApproves(authorId: number, e: Pick<Entry, 'kind' | 'spaceId'>) {
	return db
		.select()
		.from(user)
		.where(and(ne(user.id, authorId), ne(user.provider, 'system'), isNull(user.bannedAt)))
		.all()
		.some((u) => canApprove(u, e));
}

/**
 * Whether an author who may approve can approve their own revision: when the
 * instance allows it, or while nobody else could. A new instance has one
 * account; without this its first standard would wait for ever. The sign-off and
 * the provenance agents read name the approver as the author either way.
 */
export const mayReviewOwn = (authorId: number, e: Pick<Entry, 'kind' | 'spaceId'>) =>
	getSettings().selfReview || !someoneElseApproves(authorId, e);

/**
 * Where a new instance stands, for the first steps shown to its admins: whether
 * agents have a standard to read, whether one has read anything, and whether a
 * second person can approve.
 */
export function firstSteps(viewer: User) {
	const queue = reviewQueue(viewer).filter((q) => q.viewerCanApprove && !q.reviewedByViewer);
	const steps = {
		/** Standards agents get now. */
		standards: listMachineEntries('standard').length,
		/** What waits for this admin's decision, the starter entries among it. */
		waiting: queue.length,
		/** Whether an agent has connected over MCP, or called with a token. */
		connected:
			getSettings().agentSeen ||
			!!db
				.select({ id: apiToken.id })
				.from(apiToken)
				.innerJoin(user, eq(apiToken.userId, user.id))
				.where(and(isNotNull(apiToken.lastUsedAt), ne(user.provider, 'system')))
				.get(),
		/** Whether anyone else could approve a standard. */
		company: someoneElseApproves(viewer.id, { kind: 'standard', spaceId: -1 })
	};
	return { ...steps, done: steps.standards > 0 && steps.connected };
}

/** Who may approve, in words, for the review page. */
export function approversLabel(e: Pick<Entry, 'kind' | 'spaceId'>) {
	if (reviewedByReviewers(e.kind)) return 'reviewers, owners of the space and admins';
	return ownersOf(e.spaceId).length
		? 'owners of the space and admins'
		: 'admins (the space has no owners yet)';
}

/* ------------------------------------------------------------------ search */

const statements = new Map<string, Statement<unknown[]>>();
const stmt = (source: string) => {
	let s = statements.get(source);
	if (!s) statements.set(source, (s = sqlite.prepare<unknown[]>(source)));
	return s;
};

function ftsQuery(q: string, mode: 'and' | 'or') {
	const words = q.match(/[\p{L}\p{N}][\p{L}\p{N}._+-]*/gu)?.slice(0, 12) ?? [];
	if (!words.length) return null;
	const quoted = words.map((w, i) => {
		const term = `"${w.replace(/"/g, '""')}"`;
		return i === words.length - 1 && w.length >= 2 ? `${term}*` : term;
	});
	return quoted.join(mode === 'and' ? ' ' : ' OR ');
}

function searchIds(q: string, audience: 'people' | 'agents', limit: number, kind?: Kind): number[] {
	const query = stmt(
		`SELECT rowid AS id FROM entry_search WHERE entry_search MATCH ? AND audience = ? ${kind ? 'AND kind = ?' : ''} ORDER BY bm25(entry_search, 0, 0, 0, 0, 10, 4, 1, 3) LIMIT ?`
	);
	for (const mode of ['and', 'or'] as const) {
		const match = ftsQuery(q, mode);
		if (!match) return [];
		const args = kind ? [match, audience, kind, limit] : [match, audience, limit];
		const rows = query.all(...args) as { id: number }[];
		if (rows.length) return rows.map((r) => Math.floor(r.id / 2));
	}
	return [];
}

/** The revision people see: the current one, else the latest pending one. */
function visibleRevision(e: Entry): Revision | null {
	if (e.currentRevisionId) return revisionById(e.currentRevisionId);
	return (
		db
			.select()
			.from(revision)
			.where(and(eq(revision.entryId, e.id), eq(revision.status, 'pending')))
			.orderBy(desc(revision.number))
			.get() ?? null
	);
}

let titles: Map<string, { kind: Kind; r: Revision }> | null = null;

/** Every project datasheet people can see, for pickers and the map of projects. */
export function listProjects() {
	return db
		.select()
		.from(entry)
		.where(eq(entry.kind, 'datasheet'))
		.orderBy(asc(entry.slug))
		.all()
		.flatMap((e) => {
			const r = visibleRevision(e);
			return r && r.about === 'project' ? [{ slug: e.slug, title: r.title }] : [];
		});
}

/**
 * The map of projects for people: each project datasheet with what belongs to
 * it, then the domains and features that belong to no project.
 */
export function projectsOverview(lang: Lang = 'en') {
	const visible = db
		.select()
		.from(entry)
		.orderBy(asc(entry.slug))
		.all()
		.flatMap((e) => {
			const r = visibleRevision(e);
			return r ? [{ e, r }] : [];
		});
	const sheets = visible.filter(({ e }) => e.kind === 'datasheet');
	const projects = sheets
		.filter(({ r }) => r.about === 'project')
		.map(({ e, r }) => ({
			slug: e.slug,
			...shownIn(e.kind, r, lang),
			// Names and versions only: the notes are on the datasheet.
			stack: r.environment.map((x) => `${x.component} ${x.version}`).join(' · '),
			tags: r.tags,
			partOf: r.partOf,
			uses: r.uses,
			members: visible
				.filter(({ e: m, r: mr }) => mr.project === e.slug && m.slug !== e.slug)
				.map(({ e: m, r: mr }) => memberOf(m, mr, lang))
		}));
	const known = new Set(projects.map((p) => p.slug));
	const loose = sheets
		.filter(({ r }) => r.about !== 'project' && !(r.project && known.has(r.project)))
		.map(({ e, r }) => ({ slug: e.slug, about: r.about, ...shownIn(e.kind, r, lang) }));
	return { projects, loose };
}

/** One entry in a project's listing; a plan says where it stands. */
function memberOf(e: Entry, r: Revision, lang: Lang) {
	return {
		slug: e.slug,
		kind: e.kind,
		about: r.about,
		...shownIn(e.kind, r, lang),
		stage: r.stage,
		target: r.target,
		open: r.tasks.filter((t) => !t.done).length,
		total: r.tasks.length
	};
}

/** What people see that belongs to a project: its features, recipes, skills… */
export function projectMembers(project: string, lang: Lang = 'en') {
	return db
		.select()
		.from(entry)
		.orderBy(asc(entry.slug))
		.all()
		.flatMap((e) => {
			const r = e.slug === project ? null : visibleRevision(e);
			return r && r.project === project ? [memberOf(e, r, lang)] : [];
		});
}

/** The project datasheets people can see, with how they are tied together. */
export function projectRelations() {
	return db
		.select()
		.from(entry)
		.where(eq(entry.kind, 'datasheet'))
		.orderBy(asc(entry.slug))
		.all()
		.flatMap((e) => {
			const r = visibleRevision(e);
			return r && r.about === 'project'
				? [{ slug: e.slug, title: r.title, summary: r.summary, partOf: r.partOf, uses: r.uses }]
				: [];
		});
}

/** Every project datasheet with its relations and open tasks: the graph of projects. */
export function projectsGraph(lang: Lang = 'en'): GraphProject[] {
	const plans = listPlans().filter((pl) => isOpenStage(pl.stage));
	const openIn = (slug: string) =>
		plans.reduce((n, pl) => n + pl.tasks.filter((t) => !t.done && concerns(pl, t, slug)).length, 0);
	return db
		.select()
		.from(entry)
		.where(eq(entry.kind, 'datasheet'))
		.orderBy(asc(entry.slug))
		.all()
		.flatMap((e) => {
			const r = visibleRevision(e);
			if (!r || r.about !== 'project') return [];
			const shown = shownIn(e.kind, r, lang);
			return [
				{
					slug: e.slug,
					title: shown.title,
					summary: shown.summary,
					partOf: r.partOf,
					uses: r.uses,
					open: openIn(e.slug)
				}
			];
		});
}

/** One project, its entries, and the links and plans that reach other projects. */
export function projectGraph(slug: string, lang: Lang = 'en'): ProjectGraphInput | null {
	const all = projectsGraph(lang);
	const project = all.find((x) => x.slug === slug);
	if (!project) return null;
	const members = projectMembers(slug, lang);
	// Which project each entry people can see belongs to: links resolve through it.
	const owner = new Map<string, string>();
	for (const e of db.select().from(entry).all()) {
		const r = visibleRevision(e);
		if (!r) continue;
		const proj = e.kind === 'datasheet' && r.about === 'project' ? e.slug : r.project;
		if (proj) owner.set(e.slug, proj);
	}
	const ids = db
		.select({ id: entry.id, slug: entry.slug })
		.from(entry)
		.where(inArray(entry.slug, [slug, ...members.map((m) => m.slug)]))
		.all();
	const links = ids.flatMap(({ id, slug: from }) =>
		db
			.select({ to: link.toSlug })
			.from(link)
			.where(eq(link.fromEntryId, id))
			.all()
			.map((l) => ({ from, to: l.to, toProject: owner.get(l.to) ?? null }))
			.filter((l) => l.toProject && l.toProject !== slug)
	);
	const touches = listPlans()
		.filter((pl) => pl.project === slug && isOpenStage(pl.stage))
		.flatMap((pl) => {
			const counts = new Map<string, number>();
			for (const t of pl.tasks)
				if (!t.done && t.project && t.project !== slug)
					counts.set(t.project, (counts.get(t.project) ?? 0) + 1);
			return [...counts].map(([project, open]) => ({ plan: pl.slug, project, open }));
		});
	return {
		project,
		all,
		entries: members.map((m) => ({
			slug: m.slug,
			kind: m.kind,
			about: m.about,
			title: m.title,
			open: m.open,
			total: m.total,
			stage: m.stage
		})),
		links,
		touches
	};
}

/** Title of an entry people can see, for [[links]]; null when there is none. */
export function titleOf(slug: string, lang: Lang = 'en') {
	if (!titles) {
		titles = new Map();
		for (const e of db.select().from(entry).all()) {
			const r = visibleRevision(e);
			if (r) titles.set(e.slug, { kind: e.kind, r });
		}
	}
	const found = titles.get(slug);
	return found ? shownIn(found.kind, found.r, lang).title : null;
}

export function syncSearch(entryId: number) {
	titles = null;
	const e = db.select().from(entry).where(eq(entry.id, entryId)).get();
	stmt('DELETE FROM entry_search WHERE rowid IN (?, ?)').run(entryId * 2, entryId * 2 + 1);
	if (!e) return;
	const sp = db.select().from(space).where(eq(space.id, e.spaceId)).get()!;
	const insert = stmt(
		'INSERT INTO entry_search (rowid, slug, kind, space, audience, title, summary, body, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
	);
	const people = visibleRevision(e);
	if (people) {
		const c = contentOf(people);
		insert.run(
			entryId * 2,
			e.slug,
			e.kind,
			sp.slug,
			'people',
			c.title,
			c.summary,
			searchBody(c),
			c.tags.join(' ')
		);
	}
	const reviewed = e.suspendedAt ? null : revisionById(e.reviewedRevisionId);
	if (reviewed) {
		const c = contentOf(reviewed);
		insert.run(
			entryId * 2 + 1,
			e.slug,
			e.kind,
			sp.slug,
			'agents',
			c.title,
			c.summary,
			searchBody(c),
			c.tags.join(' ')
		);
	}
}

function syncLinks(entryId: number) {
	db.delete(link).where(eq(link.fromEntryId, entryId)).run();
	const e = db.select().from(entry).where(eq(entry.id, entryId)).get();
	const r = e ? revisionById(e.currentRevisionId) : null;
	if (!e || !r) return;
	for (const to of linkedSlugs(contentOf(r))) {
		if (to !== e.slug)
			db.insert(link).values({ fromEntryId: entryId, toSlug: to }).onConflictDoNothing().run();
	}
}

export function rebuildIndexes() {
	stmt('DELETE FROM entry_search').run();
	for (const { id } of db.select({ id: entry.id }).from(entry).all()) {
		syncSearch(id);
		syncLinks(id);
	}
}

/* ------------------------------------------------------------------- state */

export function stateOf(
	e: Pick<Entry, 'currentRevisionId' | 'suspendedAt'>,
	r: Pick<Revision, 'status' | 'reviewedAt'>,
	objections = 0
): StateName {
	if (r.status === 'pending') {
		if (objections) return 'objected';
		return e.currentRevisionId ? 'pending' : 'preview';
	}
	if (r.status === 'current') {
		if (e.suspendedAt) return 'suspended';
		return r.reviewedAt ? 'reviewed' : 'unreviewed';
	}
	return r.status;
}

/* ------------------------------------------------------------------- reads */

export interface ListedEntry {
	slug: string;
	kind: Kind;
	space: { slug: string; name: string };
	title: string;
	summary: string;
	/** The language of the title and summary. */
	lang: Lang;
	/** The languages it can be read in besides English. */
	langs: TranslationLang[];
	tags: string[];
	environment: Revision['environment'];
	number: number;
	tokens: number;
	state: StateName;
	updatedAt: Date;
}

export function listEntries(
	opts: { q?: string; tag?: string; kind?: Kind; space?: string; lang?: Lang } = {}
): ListedEntry[] {
	const ids = opts.q ? searchIds(opts.q, 'people', 300, opts.kind) : null;
	if (ids && !ids.length) return [];
	const spaces = new Map(
		db
			.select()
			.from(space)
			.all()
			.map((s) => [s.id, s])
	);
	const filters = [];
	if (ids) filters.push(inArray(entry.id, ids));
	if (opts.kind) filters.push(eq(entry.kind, opts.kind));
	if (opts.space) {
		const s = [...spaces.values()].find((x) => x.slug === opts.space);
		if (!s) return [];
		filters.push(eq(entry.spaceId, s.id));
	}
	const entries = db
		.select()
		.from(entry)
		.where(filters.length ? and(...filters) : undefined)
		.all();

	const rows: (ListedEntry & { id: number })[] = [];
	for (const e of entries) {
		const r = visibleRevision(e);
		if (!r) continue;
		if (opts.tag && !r.tags.includes(opts.tag)) continue;
		const s = spaces.get(e.spaceId)!;
		rows.push({
			id: e.id,
			slug: e.slug,
			kind: e.kind,
			space: { slug: s.slug, name: s.name },
			...shownIn(e.kind, r, opts.lang ?? 'en'),
			langs: translatedInto(e.kind, r),
			tags: r.tags,
			environment: r.environment,
			number: r.number,
			tokens: r.tokens,
			state: stateOf(e, r),
			updatedAt: r.publishedAt ?? r.createdAt
		});
	}
	if (ids) rows.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
	else rows.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
	return rows;
}

/** Tags people can filter by, most used first: of every entry, or of one kind. */
export function allTags(opts: { kind?: Kind } = {}) {
	const counts = new Map<string, number>();
	for (const r of listEntries(opts))
		for (const t of r.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
	return [...counts]
		.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
		.map(([tag, n]) => ({ tag, n }));
}

/** Approvers' handles; one who approved their own revision is marked as its author. */
function approvers(revisionId: number) {
	const authorId = revisionById(revisionId)?.authorId;
	return db
		.select({ id: user.id, handle: user.handle, providerUserId: user.providerUserId })
		.from(review)
		.innerJoin(user, eq(review.reviewerId, user.id))
		.where(and(eq(review.revisionId, revisionId), eq(review.verdict, 'approve')))
		.orderBy(asc(review.createdAt))
		.all()
		.map((r) =>
			r.providerUserId.startsWith('sync:')
				? "its repository's reviewers"
				: r.id === authorId
					? `${r.handle} (author)`
					: r.handle
		);
}

/**
 * Who vouched for what agents read in a revision. One that only ticked tasks
 * was reviewed through the revision it ticked: their reviewers stand.
 */
function vouchedBy<T>(revisionId: number, approvalsOf: (id: number) => T[]): T[] {
	let r = revisionById(revisionId);
	for (let i = 0; r && i < 200; i++) {
		const found = approvalsOf(r.id);
		if (found.length || !r.parentId) return found;
		r = revisionById(r.parentId);
	}
	return [];
}

const servedReviewers = (revisionId: number) => vouchedBy(revisionId, approvers);

/**
 * The same approvals with their dates, as OKF actors: a person, or the process
 * that brought an entry reviewed in git, where Memoria does not know who read it.
 */
const servedVerifications = (revisionId: number) =>
	vouchedBy(revisionId, (id): Verification[] =>
		db
			.select({
				handle: user.handle,
				provider: user.provider,
				at: review.createdAt
			})
			.from(review)
			.innerJoin(user, eq(review.reviewerId, user.id))
			.where(and(eq(review.revisionId, id), eq(review.verdict, 'approve')))
			.orderBy(asc(review.createdAt))
			.all()
			.map((r) => ({
				by: `${r.provider === 'system' ? 'process' : 'human'}:${r.handle}`,
				at: r.at
			}))
	);

/** Whether an account is a space's repository sync, whose revisions were reviewed in git. */
export const isSyncAccount = (u: { provider: string; handle: string }) =>
	u.provider === 'system' && u.handle.startsWith('git-');

export function approversByRevision(ids: number[]) {
	const map = new Map<number, string[]>();
	if (!ids.length) return map;
	const rows = db
		.select({ revisionId: review.revisionId, handle: user.handle })
		.from(review)
		.innerJoin(user, eq(review.reviewerId, user.id))
		.where(and(inArray(review.revisionId, ids), eq(review.verdict, 'approve')))
		.orderBy(asc(review.createdAt))
		.all();
	for (const r of rows) map.set(r.revisionId, [...(map.get(r.revisionId) ?? []), r.handle]);
	return map;
}

export interface ReviewRow {
	id: number;
	verdict: 'approve' | 'object';
	comment: string;
	createdAt: Date;
	reviewer: UserBrief;
}

export function reviewsFor(revisionId: number): ReviewRow[] {
	return db
		.select({
			id: review.id,
			verdict: review.verdict,
			comment: review.comment,
			createdAt: review.createdAt,
			reviewer: userBrief
		})
		.from(review)
		.innerJoin(user, eq(review.reviewerId, user.id))
		.where(eq(review.revisionId, revisionId))
		.orderBy(asc(review.createdAt))
		.all();
}

export interface RevisionRow extends Revision {
	author: UserBrief;
}

function revisionsOf(entryId: number): RevisionRow[] {
	return db
		.select({ revision, author: userBrief })
		.from(revision)
		.innerJoin(user, eq(revision.authorId, user.id))
		.where(eq(revision.entryId, entryId))
		.orderBy(desc(revision.number))
		.all()
		.map((r) => ({ ...r.revision, author: r.author }));
}

/** A revision of an entry by its number, as "r3" names it. */
export function revisionNumbered(entryId: number, n: number) {
	return (
		db
			.select()
			.from(revision)
			.where(and(eq(revision.entryId, entryId), eq(revision.number, n)))
			.get() ?? null
	);
}

export function getEntryBySlug(slug: string) {
	return db.select().from(entry).where(eq(entry.slug, slug)).get() ?? null;
}

export function backlinks(slug: string) {
	return db
		.select({ slug: entry.slug, kind: entry.kind, currentRevisionId: entry.currentRevisionId })
		.from(link)
		.innerJoin(entry, eq(link.fromEntryId, entry.id))
		.where(eq(link.toSlug, slug))
		.all()
		.map((b) => ({
			slug: b.slug,
			kind: b.kind,
			title: revisionById(b.currentRevisionId)?.title ?? b.slug
		}));
}

export function getEntryPage(slug: string, number?: number) {
	const e = getEntryBySlug(slug);
	if (!e) return null;
	const history = revisionsOf(e.id);
	if (!history.length) return null;
	const sp = db.select().from(space).where(eq(space.id, e.spaceId)).get()!;

	const current = history.find((r) => r.id === e.currentRevisionId) ?? null;
	const reviewed = history.find((r) => r.id === e.reviewedRevisionId) ?? null;
	const target =
		number !== undefined
			? history.find((r) => r.number === number)
			: (current ?? history.find((r) => r.status === 'pending') ?? history[0]);
	if (!target) return null;

	const previous =
		history.find((r) => r.id === target.parentId) ??
		(target.parentId === null
			? history.find((r) => r.number < target.number && r.status !== 'rejected')
			: undefined) ??
		null;

	return {
		entry: e,
		space: sp,
		owners: ownersOf(sp.id),
		revision: target,
		current,
		reviewed,
		previous,
		history,
		reviews: reviewsFor(target.id),
		pending: history.filter((r) => r.status === 'pending' && r.id !== target.id),
		backlinks: backlinks(e.slug)
	};
}

export function getRevision(id: number) {
	const row = db
		.select({ revision, entry, author: userBrief })
		.from(revision)
		.innerJoin(entry, eq(revision.entryId, entry.id))
		.innerJoin(user, eq(revision.authorId, user.id))
		.where(eq(revision.id, id))
		.get();
	if (!row) return null;
	const r = row.revision;
	const base =
		revisionById(r.parentId) ??
		(r.parentId === null
			? (db
					.select()
					.from(revision)
					.where(
						and(
							eq(revision.entryId, r.entryId),
							lt(revision.number, r.number),
							ne(revision.status, 'rejected')
						)
					)
					.orderBy(desc(revision.number))
					.get() ?? null)
			: null);
	const authorUser = db.select().from(user).where(eq(user.id, r.authorId)).get()!;
	return {
		revision: r,
		entry: row.entry,
		space: db.select().from(space).where(eq(space.id, row.entry.spaceId)).get()!,
		author: row.author,
		authorSince: authorUser.providerCreatedAt,
		authorAccepted: acceptedCount(r.authorId),
		base,
		reviews: reviewsFor(r.id),
		stale: isStale(row.entry, r)
	};
}

function isStale(e: Entry, r: Revision) {
	return (
		r.status === 'pending' && e.currentRevisionId !== null && r.parentId !== e.currentRevisionId
	);
}

/** Revisions someone approved: ticking a plan's tasks is no contribution to vouch for. */
function acceptedCount(userId: number) {
	return db
		.select({ n: countDistinct(revision.id) })
		.from(revision)
		.innerJoin(review, and(eq(review.revisionId, revision.id), eq(review.verdict, 'approve')))
		.where(and(eq(revision.authorId, userId), isNotNull(revision.reviewedAt)))
		.get()!.n;
}

/** Revisions waiting for a decision: proposals, and recipes already live but not reviewed. */
export function reviewQueue(viewer: User | null) {
	const rows = db
		.select({ revision, entry, author: userBrief, spaceName: space.name, spaceSlug: space.slug })
		.from(revision)
		.innerJoin(entry, eq(revision.entryId, entry.id))
		.innerJoin(space, eq(entry.spaceId, space.id))
		.innerJoin(user, eq(revision.authorId, user.id))
		.where(
			or(
				eq(revision.status, 'pending'),
				and(eq(revision.status, 'current'), isNull(revision.reviewedAt))
			)
		)
		.orderBy(asc(revision.createdAt))
		.all();

	return rows.map((row) => {
		const reviews = reviewsFor(row.revision.id);
		return {
			id: row.revision.id,
			slug: row.entry.slug,
			kind: row.entry.kind,
			space: { slug: row.spaceSlug, name: row.spaceName },
			number: row.revision.number,
			title: row.revision.title,
			message: row.revision.message,
			createdAt: row.revision.createdAt,
			author: row.author,
			live: row.revision.status === 'current',
			isNew: row.revision.parentId === null,
			stale: isStale(row.entry, row.revision),
			quorum: quorumFor(row.entry.kind),
			approvals: reviews.filter((r) => r.verdict === 'approve').length,
			objections: reviews.filter((r) => r.verdict === 'object').length,
			flags: row.revision.lint.length,
			viewerCanApprove:
				!!viewer &&
				canApprove(viewer, row.entry) &&
				(viewer.id !== row.revision.authorId || mayReviewOwn(viewer.id, row.entry)),
			reviewedByViewer: viewer ? reviews.some((r) => r.reviewer.id === viewer.id) : false,
			ownedByViewer: viewer ? row.author.id === viewer.id : false
		};
	});
}

export function recentChanges(limit = 100) {
	return db
		.select({
			revision,
			entry,
			author: userBrief,
			spaceName: space.name,
			spaceSlug: space.slug
		})
		.from(revision)
		.innerJoin(entry, eq(revision.entryId, entry.id))
		.innerJoin(space, eq(entry.spaceId, space.id))
		.innerJoin(user, eq(revision.authorId, user.id))
		.orderBy(desc(revision.createdAt), desc(revision.id))
		.limit(limit)
		.all()
		.map((row) => ({
			id: row.revision.id,
			slug: row.entry.slug,
			kind: row.entry.kind,
			space: { slug: row.spaceSlug, name: row.spaceName },
			number: row.revision.number,
			title: row.revision.title,
			message: row.revision.message,
			createdAt: row.revision.createdAt,
			author: row.author.handle,
			state: stateOf(row.entry, row.revision)
		}));
}

export function openReports() {
	return db
		.select({ report, slug: entry.slug, reporter: userBrief })
		.from(report)
		.innerJoin(entry, eq(report.entryId, entry.id))
		.innerJoin(user, eq(report.reporterId, user.id))
		.where(isNull(report.resolvedAt))
		.orderBy(asc(report.createdAt))
		.all()
		.map((r) => ({ ...r.report, slug: r.slug, reporter: r.reporter }));
}

export function getProfile(handle: string) {
	const u = db.select().from(user).where(eq(user.handle, handle)).get();
	if (!u) return null;
	const authored = db
		.select({ revision, entry })
		.from(revision)
		.innerJoin(entry, eq(revision.entryId, entry.id))
		.where(eq(revision.authorId, u.id))
		.orderBy(desc(revision.createdAt))
		.all()
		.map(({ revision: r, entry: e }) => ({
			id: r.id,
			number: r.number,
			title: r.title,
			message: r.message,
			createdAt: r.createdAt,
			slug: e.slug,
			kind: e.kind,
			state: stateOf(e, r)
		}));
	const reviewed = db
		.select({
			verdict: review.verdict,
			createdAt: review.createdAt,
			revisionId: review.revisionId,
			number: revision.number,
			title: revision.title,
			slug: entry.slug
		})
		.from(review)
		.innerJoin(revision, eq(review.revisionId, revision.id))
		.innerJoin(entry, eq(revision.entryId, entry.id))
		.where(eq(review.reviewerId, u.id))
		.orderBy(desc(review.createdAt))
		.all();
	return { user: u, authored, reviewed, accepted: acceptedCount(u.id), owns: ownedSpaces(u.id) };
}

/* ----------------------------------------------------------------- agents */

export interface MachineEntry {
	revisionId: number;
	slug: string;
	kind: Kind;
	space: string;
	number: number;
	hash: string;
	tokens: number;
	content: EntryContent;
	reviewers: string[];
	reviewedAt: Date | null;
}

const provenance = (m: MachineEntry): Provenance => ({
	slug: m.slug,
	kind: m.kind,
	space: m.space,
	number: m.number,
	hash: m.hash,
	reviewers: m.reviewers,
	file: localPath(m.slug) ?? undefined
});

function machineEntry(e: Entry): MachineEntry | null {
	if (!e.reviewedRevisionId || e.suspendedAt) return null;
	const r = revisionById(e.reviewedRevisionId);
	if (!r) return null;
	const sp = db.select({ slug: space.slug }).from(space).where(eq(space.id, e.spaceId)).get()!;
	return {
		revisionId: r.id,
		slug: e.slug,
		kind: e.kind,
		space: sp.slug,
		number: r.number,
		hash: r.hash,
		tokens: r.tokens,
		content: contentOf(r),
		reviewers: servedReviewers(r.id),
		reviewedAt: r.reviewedAt
	};
}

/** What agents may read: the reviewed revision of an entry that is not suspended. */
export function getMachineEntry(slug: string) {
	const e = getEntryBySlug(slug);
	return e ? machineEntry(e) : null;
}

export function machineMarkdown(
	m: MachineEntry,
	opts: { full?: boolean; sections?: string[] } = {}
) {
	return toMarkdown(m.kind, m.content, provenance(m), opts);
}

export function machineSkillMd(m: MachineEntry) {
	return toSkillMd(m.content, provenance(m));
}

export function listMachineEntries(kind?: Kind): MachineEntry[] {
	const rows = db
		.select()
		.from(entry)
		.where(
			and(
				isNotNull(entry.reviewedRevisionId),
				isNull(entry.suspendedAt),
				kind ? eq(entry.kind, kind) : undefined
			)
		)
		.orderBy(asc(entry.slug))
		.all();
	return rows.map(machineEntry).filter((m): m is MachineEntry => !!m);
}

/** Everything agents may read, as the files of an Open Knowledge Format bundle. */
export function okfFiles() {
	const s = getSettings();
	return okfBundle(
		listMachineEntries().map((m) => ({
			slug: m.slug,
			kind: m.kind,
			space: m.space,
			content: m.content,
			revision: LOCAL ? undefined : m.number,
			verified: servedVerifications(m.revisionId)
		})),
		{
			title: s.name,
			description: s.description,
			spaces: new Map(
				db
					.select()
					.from(space)
					.all()
					.map((x) => [x.slug, x])
			)
		}
	);
}

export function searchMachine(q: string, limit = 8, kind?: Kind): MachineEntry[] {
	const ids = searchIds(q, 'agents', limit, kind);
	if (!ids.length) return [];
	const rows = db.select().from(entry).where(inArray(entry.id, ids)).all();
	return ids
		.map((id) => rows.find((r) => r.id === id))
		.map((e) => (e ? machineEntry(e) : null))
		.filter((m): m is MachineEntry => !!m);
}

/**
 * Reviewed standards that apply to a project: those sharing a tag with it,
 * plus those tagged "all". No tags means every standard. A standard that
 * belongs to one project applies only when that project is named.
 */
export function standardsFor(opts: { tags?: string[]; space?: string; project?: string } = {}) {
	const tags = (opts.tags ?? []).map((t) => t.trim().toLowerCase()).filter(Boolean);
	return listMachineEntries('standard').filter(
		(m) =>
			(!opts.space || m.space === opts.space) &&
			(!m.content.project || m.content.project === opts.project) &&
			(!tags.length ||
				m.content.tags.includes('all') ||
				m.content.tags.some((t) => tags.includes(t)))
	);
}

const firstSentence = (s: string) => {
	const i = s.search(/[.!?](\s|$)/);
	if (i > 0 && i < 180) return s.slice(0, i + 1);
	return s.length > 180 ? s.slice(0, 177) + '…' : s;
};

/** One line per entry in a map or a context: what it is, and what it costs to read. */
const oneLine = (m: MachineEntry) =>
	`- ${m.slug}: ${m.content.title}. ${firstSentence(m.content.summary)} (${m.tokens} tokens)`;

const isProject = (m: MachineEntry) => m.kind === 'datasheet' && m.content.about === 'project';

/**
 * Everything an agent needs to start work in a project, in one call: its
 * datasheet's first layer, its features, recipes and skills in one line each,
 * and the rules of the standards that apply to its stack.
 */
export function contextMarkdown(project: string, extraTags: string[], instance: string) {
	const all = listMachineEntries();
	const sheet = all.find((m) => m.slug === project);
	const related = all.filter((m) => m.content.project === project && m.slug !== project);
	if (!sheet && !related.length) {
		const known = all.filter(isProject).map((m) => m.slug);
		return `No project "${project}" in ${instance}. Projects: ${known.join(', ') || 'none yet'}.\n`;
	}
	const out: string[] = [];
	if (sheet) out.push(machineMarkdown(sheet).trimEnd(), '');
	else out.push(`# ${project}`, 'This project has no datasheet yet.', '');
	// What it is made of and what depends on it: a change here reaches them.
	const projects = all.filter(isProject);
	const madeOf = projects.filter((m) => m.content.partOf === project).map((m) => m.slug);
	const usedBy = projects
		.filter((m) => m.content.uses.some((x) => x.project === project))
		.map((m) => m.slug);
	if (madeOf.length) out.push(`Made of: ${madeOf.join(', ')}`, '');
	if (usedBy.length) out.push(`Used by: ${usedBy.join(', ')}`, '');
	const group = (label: string, list: MachineEntry[]) => {
		if (list.length) out.push(`## ${label}`, ...list.map(oneLine), '');
	};
	const plans = related.filter((m) => m.kind === 'plan');
	const openPlans = plans.filter((m) => isOpenStage(m.content.stage));
	if (openPlans.length)
		out.push(
			'## Plans',
			...openPlans.map(
				(m) =>
					`- ${m.slug}: ${m.content.title} (${[m.content.stage, m.content.target, progress(m.content.tasks)].filter(Boolean).join(', ')}; ${m.tokens} tokens)`
			),
			''
		);
	// The tasks of active plans that are done in this project, wherever the plan lives.
	const tasks = all
		.filter((m) => m.kind === 'plan' && m.content.stage === 'active')
		.flatMap((m) =>
			m.content.tasks
				.filter((t) => !t.done && involves(m.content, t, project))
				.map((t) => taskLine(t, { plan: m.slug }))
		);
	if (tasks.length) {
		const shown = tasks.slice(0, 15);
		out.push(
			'## Open tasks',
			...shown,
			...(tasks.length > shown.length
				? [`${tasks.length - shown.length} more: \`todo\` with this project.`]
				: []),
			''
		);
	}
	const sheets = related.filter((m) => m.kind === 'datasheet');
	group(
		'Features',
		sheets.filter((m) => m.content.about !== 'domain')
	);
	group(
		'Domains',
		sheets.filter((m) => m.content.about === 'domain')
	);
	group(
		'Articles',
		related.filter((m) => m.kind === 'article')
	);
	group(
		'Recipes',
		related.filter((m) => m.kind === 'recipe')
	);
	group(
		'Skills',
		related.filter((m) => m.kind === 'skill')
	);

	const tags = [...new Set([...(sheet?.content.tags ?? []), ...extraTags])].filter(
		(t) => t !== 'all'
	);
	const standards = standardsFor({ tags, project });
	out.push(
		`## Standards${tags.length ? ` for ${tags.join(', ')}` : ''}`,
		standards.length
			? 'MUST rules are mandatory; SHOULD rules need a stated reason to skip.'
			: 'No reviewed standard applies.',
		''
	);
	for (const m of standards) out.push(standardDigest(m.content, provenance(m)), '');
	out.push('Read any entry with `get`, a datasheet section with `get` and `section`.');
	return out.join('\n').trimEnd() + '\n';
}

/**
 * Every project and its features in one line each, so an agent can see what
 * exists before building it again. With a query, only the datasheets that match.
 */
export function mapMarkdown(query: string, instance: string) {
	const all = listMachineEntries();
	const bySlug = new Map(all.map((m) => [m.slug, m]));
	const out: string[] = [];
	if (query.trim()) {
		const hits = searchMachine(query, 30, 'datasheet');
		out.push(`# ${instance}: datasheets matching "${query}"`, '');
		if (!hits.length) out.push('Nothing matches. Try other words, or `search` for recipes.');
		for (const m of hits) {
			const owner = m.content.project && m.content.project !== m.slug ? m.content.project : null;
			out.push(`${oneLine(m)}${owner ? ` In ${bySlug.get(owner)?.content.title ?? owner}.` : ''}`);
		}
		return out.join('\n').trimEnd() + '\n';
	}
	const projects = all.filter(isProject);
	out.push(
		`# ${instance}: projects`,
		`${projects.length} project${projects.length === 1 ? '' : 's'}. Before working in one, call \`context\` with its slug.`,
		''
	);
	const listed = new Set<string>();
	for (const p of projects) {
		listed.add(p.slug);
		const ties = [
			p.content.partOf ? `Part of ${p.content.partOf}` : '',
			p.content.uses.length ? `uses ${p.content.uses.map((x) => x.project).join(', ')}` : ''
		].filter(Boolean);
		out.push(
			`## ${p.slug}: ${p.content.title}. ${firstSentence(p.content.summary)}${ties.length ? ` ${cap(ties.join('; '))}.` : ''}`
		);
		const own = all.filter((m) => m.content.project === p.slug && m.slug !== p.slug);
		for (const f of own.filter((m) => m.kind === 'datasheet')) {
			listed.add(f.slug);
			out.push(oneLine(f));
		}
		const others = own.filter((m) => m.kind !== 'datasheet');
		if (others.length) {
			const counts = (['article', 'recipe', 'skill', 'standard', 'plan'] as const)
				.map((k) => [k, others.filter((m) => m.kind === k).length] as const)
				.filter(([, n]) => n)
				.map(([k, n]) => `${n} ${k}${n === 1 ? '' : 's'}`);
			out.push(`Also ${counts.join(', ')}, listed by \`context\`.`);
		}
		out.push('');
	}
	const loose = all.filter((m) => m.kind === 'datasheet' && !listed.has(m.slug));
	if (loose.length) out.push('## Shared datasheets', ...loose.map(oneLine), '');
	return out.join('\n').trimEnd() + '\n';
}

/**
 * The projects in one line each, for `context` called without one: the agent is
 * looking for its project, and the whole map costs it far more.
 */
export function projectsMarkdown(instance: string) {
	const projects = listMachineEntries().filter(isProject);
	const out = [
		`# ${instance}: projects`,
		projects.length
			? `${projects.length} project${projects.length === 1 ? '' : 's'}. Call \`context\` with one slug; \`map\` adds their features.`
			: 'No project yet.',
		'',
		...projects.map((p) => `- ${p.slug}: ${p.content.title}`)
	];
	return out.join('\n').trimEnd() + '\n';
}

export function standardsMarkdown(list: MachineEntry[], tags: string[], instance: string) {
	const head = `# ${instance} standards${tags.length ? ` for ${tags.join(', ')}` : ''}\n${list.length} reviewed standard${list.length === 1 ? '' : 's'}. MUST rules are mandatory; SHOULD rules need a stated reason to skip.\n`;
	if (!list.length) return head + '\nNo reviewed standard applies.\n';
	return (
		head + '\n' + list.map((m) => standardDigest(m.content, provenance(m))).join('\n\n') + '\n'
	);
}

/* --------------------------------------------------------------- mutations */

export interface Proposal {
	content: EntryContent;
	message: string;
	/** New entry. */
	slug?: string;
	kind?: Kind;
	space?: string;
	/** Edit of an existing entry. */
	entrySlug?: string;
	/** The revision the author started from, to detect edit conflicts. */
	baseRevisionId?: number | null;
}

export function propose(author: User, p: Proposal) {
	if (author.bannedAt) throw new ActionError(403, 'This account cannot propose changes.');
	// Local mode: the file is the entry. Write it; the index follows.
	if (LOCAL) return writeEntryFile(author, p);
	const settings = getSettings();

	const findings = lint(p.content);
	if (findings.some((f) => f.severity === 'block')) {
		throw new ActionError(
			422,
			'The automated checks refused this revision. Fix what they found and submit again.',
			findings
		);
	}

	const result = db.transaction((tx) => {
		let e: Entry;
		if (p.entrySlug) {
			const found = tx.select().from(entry).where(eq(entry.slug, p.entrySlug)).get();
			if (!found) throw new ActionError(404, 'That entry does not exist.');
			e = found;
			if (p.baseRevisionId !== undefined && p.baseRevisionId !== e.currentRevisionId) {
				const base = p.baseRevisionId
					? tx.select().from(revision).where(eq(revision.id, p.baseRevisionId)).get()
					: null;
				const ownDraft =
					base &&
					base.status === 'pending' &&
					base.authorId === author.id &&
					base.parentId === e.currentRevisionId;
				if (!ownDraft) {
					const now = revisionById(e.currentRevisionId);
					throw new ActionError(
						409,
						`Someone changed this entry while you were editing it${now ? ` (it is now at r${now.number})` : ''}. Copy your text, reload the editor, and apply your change again on top of theirs.`
					);
				}
			}
		} else {
			if (!p.slug || !p.kind) throw new ActionError(400, 'A new entry needs a type and a slug.');
			if (tx.select({ id: entry.id }).from(entry).where(eq(entry.slug, p.slug)).get()) {
				throw new ActionError(
					409,
					`An entry already uses the slug “${p.slug}”. Edit it, or pick another slug.`
				);
			}
			const sp = tx
				.select()
				.from(space)
				.where(eq(space.slug, p.space || DEFAULT_SPACE))
				.get();
			if (!sp) throw new ActionError(400, 'That space does not exist.');
			e = tx
				.insert(entry)
				.values({ slug: p.slug, kind: p.kind, spaceId: sp.id, createdBy: author.id })
				.returning()
				.get();
		}

		// Translations the proposal does not touch carry over from the revision it started from.
		const base = tx
			.select()
			.from(revision)
			.where(eq(revision.id, p.baseRevisionId ?? e.currentRevisionId ?? -1))
			.get();
		const content = settleTranslations(
			e.kind,
			{ ...p.content, translations: { ...base?.translations, ...p.content.translations } },
			base ? contentOf(base) : null
		);
		const checked = lint(content);
		if (checked.some((f) => f.severity === 'block'))
			throw new ActionError(
				422,
				'The automated checks refused this revision. Fix what they found and submit again.',
				checked
			);
		const hash = hashContent(e.kind, content);
		const same = tx
			.select({ id: revision.id })
			.from(revision)
			.where(
				and(
					eq(revision.entryId, e.id),
					eq(revision.hash, hash),
					inArray(revision.status, ['current', 'pending'])
				)
			)
			.get();
		if (same)
			throw new ActionError(409, 'Nothing changed: this content is already current or in review.');

		// A revision that only ticks tasks of the current one adds no text: it is
		// current at once, and reviewed when what it ticks was.
		const currentRev = e.currentRevisionId
			? tx.select().from(revision).where(eq(revision.id, e.currentRevisionId)).get()
			: null;
		const ticks =
			!!currentRev &&
			(p.baseRevisionId === undefined || p.baseRevisionId === currentRev.id) &&
			onlyTicks(e.kind, contentOf(currentRev), content);
		const ticksReviewed = ticks && e.reviewedRevisionId === currentRev!.id;
		const immediate =
			ticks || (reviewedByReviewers(e.kind) && settings.recipePublishing === 'immediate');

		// A new proposal from the same author replaces their own earlier one in
		// review; ticking a task leaves it be.
		if (!ticks)
			tx.update(revision)
				.set({ status: 'withdrawn', closedAt: new Date() })
				.where(
					and(
						eq(revision.entryId, e.id),
						eq(revision.authorId, author.id),
						eq(revision.status, 'pending')
					)
				)
				.run();

		if (!immediate && author.provider !== 'system') {
			const open = tx
				.select({ n: count() })
				.from(revision)
				.where(and(eq(revision.authorId, author.id), eq(revision.status, 'pending')))
				.get()!.n;
			if (open >= settings.maxPending) {
				throw new ActionError(
					429,
					`You already have ${open} revisions in review. Wait for a decision, or withdraw one.`
				);
			}
		}

		const number =
			(tx
				.select({ n: max(revision.number) })
				.from(revision)
				.where(eq(revision.entryId, e.id))
				.get()?.n ?? 0) + 1;
		const sp = tx.select({ slug: space.slug }).from(space).where(eq(space.id, e.spaceId)).get()!;
		const now = new Date();
		const tokens = countTokens(
			toMarkdown(e.kind, content, {
				slug: e.slug,
				kind: e.kind,
				space: sp.slug,
				number,
				hash,
				reviewers: []
			})
		);

		const r = tx
			.insert(revision)
			.values({
				entryId: e.id,
				number,
				parentId: e.currentRevisionId,
				authorId: author.id,
				status: immediate ? 'current' : 'pending',
				message: p.message,
				...content,
				hash,
				tokens,
				lint: checked,
				publishedAt: immediate ? now : null,
				reviewedAt: ticksReviewed ? now : null
			})
			.returning()
			.get();

		if (immediate) {
			if (e.currentRevisionId) {
				tx.update(revision)
					.set({ status: 'superseded', closedAt: now })
					.where(eq(revision.id, e.currentRevisionId))
					.run();
			}
			e = tx
				.update(entry)
				.set({
					currentRevisionId: r.id,
					...(ticksReviewed ? { reviewedRevisionId: r.id } : {})
				})
				.where(eq(entry.id, e.id))
				.returning()
				.get();
		}
		return { entry: e, revision: r, immediate, ticked: ticksReviewed };
	});

	syncLinks(result.entry.id);
	syncSearch(result.entry.id);
	return result;
}

/* ------------------------------------------------------------------ plans */

export interface TaskChange {
	tick?: number[];
	untick?: number[];
	/** New tasks: their text, and optionally who, project and details. */
	add?: Partial<Task>[];
	message?: string;
}

const taskList = (ids: number[]) => ids.map((i) => `#${i}`).join(', ');

/**
 * Ticks, unticks and adds tasks in a plan. Ticks are served to agents at once:
 * on the current revision, and on the reviewed one when people read a newer
 * text that is not reviewed yet. Added tasks are new text, reviewed as usual.
 */
export function changeTasks(author: User, slug: string, ch: TaskChange) {
	const e = getEntryBySlug(slug);
	if (!e) throw new ActionError(404, `No plan “${slug}”.`);
	if (e.kind !== 'plan') throw new ActionError(400, `“${slug}” is a ${e.kind}, not a plan.`);
	let current = revisionById(e.currentRevisionId);
	if (!current) throw new ActionError(409, 'This plan is still in review: decide on it first.');
	const c = contentOf(current);
	const tick = new Set(ch.tick ?? []);
	const untick = new Set(ch.untick ?? []);
	const known = new Set(c.tasks.map((t) => t.id));
	const unknown = [...tick, ...untick].filter((id) => !known.has(id));
	if (unknown.length)
		throw new ActionError(
			404,
			`No task ${taskList(unknown)} in ${slug}. Its tasks: ${taskList([...known])}.`
		);
	const both = [...tick].filter((id) => untick.has(id));
	if (both.length) throw new ActionError(400, `Tick or untick ${taskList(both)}, not both.`);

	const toTick = c.tasks.filter((t) => tick.has(t.id) && !t.done).map((t) => t.id);
	const toUntick = c.tasks.filter((t) => untick.has(t.id) && t.done).map((t) => t.id);
	const apply = (tasks: Task[], on: Set<number>, off: Set<number>) =>
		numberTasks(
			tasks.map((t) =>
				on.has(t.id) && !t.done
					? { ...t, done: true, doneOn: null }
					: off.has(t.id) && t.done
						? { ...t, done: false, doneOn: null }
						: t
			)
		);
	const said = [
		toTick.length ? `Ticked ${taskList(toTick)}` : '',
		toUntick.length ? `Unticked ${taskList(toUntick)}` : ''
	]
		.filter(Boolean)
		.join('; ');
	const message = (fallback: string) =>
		(ch.message?.trim() ? `${fallback}: ${ch.message.trim()}` : fallback).slice(0, 200);
	const done: string[] = [];
	let revisionId = current.id;

	if (toTick.length || toUntick.length) {
		const on = new Set(toTick);
		const off = new Set(toUntick);
		// People read a newer text than agents: tick what agents read too, where
		// those tasks say the same thing, so no agent does them again.
		const reviewed =
			!LOCAL && e.reviewedRevisionId && e.reviewedRevisionId !== current.id
				? revisionById(e.reviewedRevisionId)
				: null;
		if (reviewed) {
			const rc = contentOf(reviewed);
			const same = (id: number) => {
				const a = rc.tasks.find((t) => t.id === id);
				const b = c.tasks.find((t) => t.id === id);
				return !!a && !!b && a.text === b.text && a.details === b.details;
			};
			const rOn = new Set(toTick.filter(same));
			const rOff = new Set(toUntick.filter(same));
			if (rOn.size || rOff.size) recordTicks(author, e, reviewed, apply(rc.tasks, rOn, rOff), said);
		}
		const r = propose(author, {
			content: { ...c, tasks: apply(c.tasks, on, off) },
			message: message(said),
			entrySlug: slug,
			baseRevisionId: current.id
		});
		revisionId = r.revision.id;
		current = r.revision as Revision;
		done.push(`${said}.`);
	}

	if (ch.add?.length) {
		const base = contentOf(current);
		const parsed = parseContent('plan', {
			...base,
			tasks: [...base.tasks, ...ch.add.map((t) => ({ ...t, id: 0, done: false, doneOn: null }))]
		});
		if (!parsed.ok)
			throw new ActionError(
				400,
				Object.entries(parsed.issues)
					.map(([k, m]) => `${k}: ${m}`)
					.join('\n')
			);
		const added = parsed.content.tasks.slice(base.tasks.length);
		const r = propose(author, {
			content: { ...parsed.content, translations: base.translations },
			message: message(`Added ${taskList(added.map((t) => t.id))}`),
			entrySlug: slug,
			baseRevisionId: LOCAL ? undefined : current.id
		});
		revisionId = r.revision.id;
		done.push(
			`Added ${added.map((t) => `#${t.id} “${t.text}”`).join(', ')}${LOCAL ? '.' : ': it waits for review before agents get it.'}`
		);
	}
	if (!done.length) done.push('Nothing to change: those tasks were already in that state.');
	return { slug, revisionId, said: done.join(' ') };
}

/**
 * A tick on the text agents read while people read a newer one: recorded as a
 * reviewed revision that never becomes current, since it adds no text.
 */
function recordTicks(author: User, e: Entry, reviewed: Revision, tasks: Task[], said: string) {
	const content = { ...contentOf(reviewed), tasks };
	const sp = db.select({ slug: space.slug }).from(space).where(eq(space.id, e.spaceId)).get()!;
	const hash = hashContent(e.kind, content);
	const now = new Date();
	db.transaction((tx) => {
		const number =
			(tx
				.select({ n: max(revision.number) })
				.from(revision)
				.where(eq(revision.entryId, e.id))
				.get()?.n ?? 0) + 1;
		const tokens = countTokens(
			toMarkdown(e.kind, content, {
				slug: e.slug,
				kind: e.kind,
				space: sp.slug,
				number,
				hash,
				reviewers: approvers(reviewed.id)
			})
		);
		const r = tx
			.insert(revision)
			.values({
				entryId: e.id,
				number,
				parentId: reviewed.id,
				authorId: author.id,
				status: 'superseded',
				message: `${said}, in the reviewed text`.slice(0, 200),
				...content,
				hash,
				tokens,
				lint: reviewed.lint,
				reviewedAt: now,
				closedAt: now
			})
			.returning()
			.get();
		tx.update(entry).set({ reviewedRevisionId: r.id }).where(eq(entry.id, e.id)).run();
	});
}

export interface PlanRow {
	slug: string;
	title: string;
	summary: string;
	space: string;
	project: string | null;
	target: string;
	stage: Stage | null;
	tasks: Task[];
	/** No reviewer has read the text people see yet. */
	unreviewed: boolean;
}

/** Every plan people can see, with its tasks: for the ToDo page and the projects. */
export function listPlans(): PlanRow[] {
	const spaces = new Map(listSpaces().map((sp) => [sp.id, sp.slug]));
	return db
		.select()
		.from(entry)
		.where(eq(entry.kind, 'plan'))
		.orderBy(asc(entry.slug))
		.all()
		.flatMap((e) => {
			const r = e.currentRevisionId ? revisionById(e.currentRevisionId) : null;
			if (!r) return [];
			return [
				{
					slug: e.slug,
					title: r.title,
					summary: r.summary,
					space: spaces.get(e.spaceId) ?? '',
					project: r.project,
					target: r.target,
					stage: r.stage,
					tasks: r.tasks,
					unreviewed: e.reviewedRevisionId !== r.id
				}
			];
		});
}

/** Whether a task is done in a project: its own, else its plan's. */
const concerns = (plan: { project: string | null }, t: Task, project: string) =>
	t.project === project || (!t.project && plan.project === project);

/** Whether a project should hear of a task: it is in the project's plan, or done in it. */
const involves = (plan: { project: string | null }, t: Task, project: string) =>
	plan.project === project || t.project === project;

/**
 * The open tasks of reviewed plans, one line each, for an agent asked what is
 * left to do: everywhere, in one project, or for one person.
 */
export function todoMarkdown(opts: { project?: string; who?: string }, instance: string) {
	const plans = listMachineEntries('plan').filter((m) => isOpenStage(m.content.stage));
	const out: string[] = [];
	let n = 0;
	const blocks: string[][] = [];
	for (const m of plans) {
		const tasks = m.content.tasks.filter(
			(t) =>
				!t.done &&
				(!opts.project || involves(m.content, t, opts.project)) &&
				(!opts.who || t.who === opts.who)
		);
		if (!tasks.length) continue;
		n += tasks.length;
		const where = [m.content.project, m.content.target, m.content.stage].filter(Boolean).join(', ');
		blocks.push([`## ${m.slug}: ${m.content.title} (${where})`, ...tasks.map((t) => taskLine(t))]);
	}
	const scope = [
		opts.project ? `in ${opts.project}` : '',
		opts.who ? `for ${opts.who === 'agent' ? 'agents' : `@${opts.who}`}` : ''
	]
		.filter(Boolean)
		.join(' ');
	out.push(
		`# ${instance}: open tasks${scope ? ` ${scope}` : ''}`,
		n
			? `${n} open task${n === 1 ? '' : 's'} in ${blocks.length} plan${blocks.length === 1 ? '' : 's'}. \`get\` a plan for the details of its tasks; tick them with \`task\`.`
			: 'Nothing open.',
		''
	);
	for (const b of blocks) out.push(...b, '');
	return out.join('\n').trimEnd() + '\n';
}

export function reviewRevision(
	reviewer: User,
	revisionId: number,
	verdict: 'approve' | 'object',
	comment: string
) {
	notInLocalMode();
	const found = getRevision(revisionId);
	if (!found) throw new ActionError(404, 'That revision does not exist.');
	const { revision: r, entry: e } = found;
	const awaiting = r.status === 'pending' || (r.status === 'current' && !r.reviewedAt);

	if (!canApprove(reviewer, e)) {
		throw new ActionError(403, `Only ${approversLabel(e)} can decide on this revision.`);
	}
	if (!awaiting) throw new ActionError(409, 'This revision is not waiting for review.');
	if (r.authorId === reviewer.id && !mayReviewOwn(reviewer.id, e))
		throw new ActionError(403, 'You cannot review your own revision: someone else can.');
	if (found.stale) {
		throw new ActionError(
			409,
			'Another revision became current since this one was proposed. The author needs to propose it again on top of it.'
		);
	}
	comment = comment.trim().slice(0, 2000);
	if (verdict === 'object' && comment.length < 3) {
		throw new ActionError(400, 'Say what is wrong, so the author can fix it.');
	}

	db.insert(review)
		.values({ revisionId, reviewerId: reviewer.id, verdict, comment })
		.onConflictDoUpdate({
			target: [review.revisionId, review.reviewerId],
			set: { verdict, comment, createdAt: new Date() }
		})
		.run();

	return complete(revisionId);
}

/** Applies the decision once the quorum of eligible approvals is reached and nobody objects. */
function complete(revisionId: number) {
	const r0 = revisionById(revisionId)!;
	const e0 = db.select().from(entry).where(eq(entry.id, r0.entryId)).get()!;
	const reviews = db
		.select({ verdict: review.verdict, id: user.id, role: user.role, bannedAt: user.bannedAt })
		.from(review)
		.innerJoin(user, eq(review.reviewerId, user.id))
		.where(eq(review.revisionId, revisionId))
		.all()
		.filter((v) => canApprove(v, e0));
	const approvals = reviews.filter((v) => v.verdict === 'approve').length;
	const objections = reviews.filter((v) => v.verdict === 'object').length;
	const quorum = quorumFor(e0.kind);
	if (objections > 0 || approvals < quorum) {
		return { done: false as const, outcome: null, approvals, objections, quorum };
	}

	const outcome = db.transaction((tx) => {
		const e = tx.select().from(entry).where(eq(entry.id, e0.id)).get()!;
		const r = tx.select().from(revision).where(eq(revision.id, revisionId)).get()!;
		const now = new Date();

		if (r.status === 'pending') {
			if (isStale(e, r)) return null;
			if (e.currentRevisionId) {
				tx.update(revision)
					.set({ status: 'superseded', closedAt: now })
					.where(eq(revision.id, e.currentRevisionId))
					.run();
			} else {
				// Drafts of an entry that was never current are moot once one of them is.
				tx.update(revision)
					.set({ status: 'superseded', closedAt: now })
					.where(
						and(
							eq(revision.entryId, e.id),
							eq(revision.status, 'pending'),
							lt(revision.number, r.number)
						)
					)
					.run();
			}
			tx.update(revision)
				.set({ status: 'current', publishedAt: now, reviewedAt: now })
				.where(eq(revision.id, r.id))
				.run();
			tx.update(entry)
				.set({ currentRevisionId: r.id, reviewedRevisionId: r.id, suspendedAt: null })
				.where(eq(entry.id, e.id))
				.run();
			return 'published' as const;
		}

		// A recipe that was already live: it is now reviewed, and agents get it.
		tx.update(revision).set({ reviewedAt: now }).where(eq(revision.id, r.id)).run();
		const prev = e.reviewedRevisionId
			? tx.select().from(revision).where(eq(revision.id, e.reviewedRevisionId)).get()
			: null;
		if (!prev || prev.number < r.number) {
			tx.update(entry).set({ reviewedRevisionId: r.id }).where(eq(entry.id, e.id)).run();
		}
		return 'reviewed' as const;
	});

	if (!outcome) return { done: false as const, outcome: null, approvals, objections, quorum };
	// Agents get the reviewed revision: its token count includes its reviewers.
	const r = revisionById(revisionId)!;
	const sp = db.select({ slug: space.slug }).from(space).where(eq(space.id, e0.spaceId)).get()!;
	const tokens = countTokens(
		toMarkdown(e0.kind, contentOf(r), {
			slug: e0.slug,
			kind: e0.kind,
			space: sp.slug,
			number: r.number,
			hash: r.hash,
			reviewers: approvers(r.id)
		})
	);
	db.update(revision).set({ tokens }).where(eq(revision.id, r.id)).run();
	syncLinks(e0.id);
	syncSearch(e0.id);
	promoteIfEarned(r.authorId);
	return { done: true as const, outcome, approvals, objections, quorum };
}

function promoteIfEarned(userId: number) {
	const after = getSettings().reviewerAfter;
	if (after <= 0) return;
	const u = db.select().from(user).where(eq(user.id, userId)).get();
	if (!u || u.role !== 'member' || u.provider === 'system') return;
	if (acceptedCount(userId) >= after)
		db.update(user).set({ role: 'reviewer' }).where(eq(user.id, userId)).run();
}

/** Puts back the revision that was current before a live, unreviewed one. */
export function revert(actor: User, revisionId: number, reason: string) {
	notInLocalMode();
	const r = revisionById(revisionId);
	if (!r) throw new ActionError(404, 'That revision does not exist.');
	const e = db.select().from(entry).where(eq(entry.id, r.entryId)).get()!;
	if (!canApprove(actor, e))
		throw new ActionError(403, `Only ${approversLabel(e)} can revert a revision.`);
	if (r.status !== 'current' || r.reviewedAt) {
		throw new ActionError(409, 'Only a current revision that is not reviewed yet can be reverted.');
	}
	reason = reason.trim();
	if (reason.length < 3) throw new ActionError(400, 'Say why, so the author understands.');

	db.transaction((tx) => {
		const now = new Date();
		const comment = `Reverted: ${reason}`;
		tx.insert(review)
			.values({ revisionId, reviewerId: actor.id, verdict: 'object', comment })
			.onConflictDoUpdate({
				target: [review.revisionId, review.reviewerId],
				set: { verdict: 'object', comment }
			})
			.run();
		tx.update(revision)
			.set({ status: 'reverted', closedAt: now })
			.where(eq(revision.id, r.id))
			.run();
		if (r.parentId) {
			tx.update(revision)
				.set({ status: 'current', closedAt: null })
				.where(eq(revision.id, r.parentId))
				.run();
		}
		tx.update(entry).set({ currentRevisionId: r.parentId }).where(eq(entry.id, e.id)).run();
	});
	syncLinks(e.id);
	syncSearch(e.id);
}

export function withdraw(actor: User, revisionId: number) {
	notInLocalMode();
	const r = revisionById(revisionId);
	if (!r) throw new ActionError(404, 'That revision does not exist.');
	if (r.authorId !== actor.id)
		throw new ActionError(403, 'Only the author can withdraw a revision.');
	if (r.status !== 'pending')
		throw new ActionError(409, 'Only a revision still in review can be withdrawn.');
	db.update(revision)
		.set({ status: 'withdrawn', closedAt: new Date() })
		.where(eq(revision.id, r.id))
		.run();
	syncSearch(r.entryId);
}

export function reject(actor: User, revisionId: number, reason: string) {
	notInLocalMode();
	const r = revisionById(revisionId);
	if (!r) throw new ActionError(404, 'That revision does not exist.');
	const e = db.select().from(entry).where(eq(entry.id, r.entryId)).get()!;
	if (!isAdmin(actor) && !isOwner(actor.id, e.spaceId)) {
		throw new ActionError(403, 'Only admins and owners of the space can reject a revision.');
	}
	if (r.status !== 'pending')
		throw new ActionError(409, 'Only a revision in review can be rejected.');
	reason = reason.trim();
	if (reason.length < 3) throw new ActionError(400, 'Give the reason for rejecting it.');
	db.transaction((tx) => {
		const comment = `Rejected: ${reason}`;
		tx.insert(review)
			.values({ revisionId, reviewerId: actor.id, verdict: 'object', comment })
			.onConflictDoUpdate({
				target: [review.revisionId, review.reviewerId],
				set: { verdict: 'object', comment }
			})
			.run();
		tx.update(revision)
			.set({ status: 'rejected', closedAt: new Date() })
			.where(eq(revision.id, r.id))
			.run();
	});
	syncSearch(r.entryId);
}

export function moveEntry(actor: User, slug: string, spaceSlug: string) {
	notInLocalMode();
	if (!isAdmin(actor)) throw new ActionError(403, 'Only admins move entries between spaces.');
	const e = getEntryBySlug(slug);
	const sp = getSpace(spaceSlug);
	if (!e || !sp) throw new ActionError(404, 'No such entry or space.');
	db.update(entry).set({ spaceId: sp.id }).where(eq(entry.id, e.id)).run();
	syncSearch(e.id);
}

export function reportEntry(actor: User, slug: string, reason: string) {
	notInLocalMode();
	const e = getEntryBySlug(slug);
	if (!e || !e.currentRevisionId) {
		throw new ActionError(404, 'Only entries with a current revision can be reported.');
	}
	reason = reason.trim().slice(0, 2000);
	if (reason.length < 10)
		throw new ActionError(400, 'Describe the problem in a sentence, so an admin can check it.');
	db.insert(report)
		.values({ entryId: e.id, revisionId: e.currentRevisionId, reporterId: actor.id, reason })
		.run();
	// A report from someone who could approve the entry takes it away from agents at once.
	const suspended = canApprove(actor, e);
	if (suspended && !e.suspendedAt) {
		db.update(entry).set({ suspendedAt: new Date() }).where(eq(entry.id, e.id)).run();
		syncSearch(e.id);
	}
	return { suspended };
}

export function resolveReport(actor: User, reportId: number, resolution: 'dismissed' | 'upheld') {
	if (!isAdmin(actor)) throw new ActionError(403, 'Only admins resolve reports.');
	const rep = db.select().from(report).where(eq(report.id, reportId)).get();
	if (!rep || rep.resolvedAt) throw new ActionError(404, 'That report is already resolved.');
	db.update(report)
		.set({ resolvedAt: new Date(), resolvedBy: actor.id, resolution })
		.where(eq(report.id, reportId))
		.run();
	if (resolution === 'dismissed') {
		const others = db
			.select({ n: count() })
			.from(report)
			.where(and(eq(report.entryId, rep.entryId), isNull(report.resolvedAt)))
			.get()!.n;
		if (!others) {
			db.update(entry).set({ suspendedAt: null }).where(eq(entry.id, rep.entryId)).run();
			syncSearch(rep.entryId);
		}
	}
}

export function setRole(actor: User, handle: string, role: User['role']) {
	if (!isAdmin(actor)) throw new ActionError(403, 'Only admins change roles.');
	const target = db.select().from(user).where(eq(user.handle, handle)).get();
	if (!target || target.provider === 'system') throw new ActionError(404, 'No such account.');
	if (target.id === actor.id)
		throw new ActionError(400, 'Ask another admin to change your own role.');
	db.update(user).set({ role }).where(eq(user.id, target.id)).run();
}

export function setBanned(actor: User, handle: string, banned: boolean) {
	if (!isAdmin(actor)) throw new ActionError(403, 'Only admins suspend accounts.');
	const target = db.select().from(user).where(eq(user.handle, handle)).get();
	if (!target || target.provider === 'system') throw new ActionError(404, 'No such account.');
	if (target.id === actor.id) throw new ActionError(400, 'You cannot suspend your own account.');
	db.update(user)
		.set({ bannedAt: banned ? new Date() : null })
		.where(eq(user.id, target.id))
		.run();
	if (banned) {
		const pending = db
			.update(revision)
			.set({ status: 'withdrawn', closedAt: new Date() })
			.where(and(eq(revision.authorId, target.id), eq(revision.status, 'pending')))
			.returning({ entryId: revision.entryId })
			.all();
		for (const p of pending) syncSearch(p.entryId);
	}
}

export function listUsers() {
	return db.select().from(user).where(ne(user.provider, 'system')).orderBy(asc(user.handle)).all();
}

export type { Space };

/* ------------------------------------------------- reviewed outside Memoria */

export interface LocalFile {
	file: string;
	slug: string;
	kind: Kind;
	space: string;
	content: EntryContent;
	hash: string;
	findings: Finding[];
}

function localSpace(slug: string) {
	return (
		getSpace(slug) ??
		db
			.insert(space)
			.values({
				slug,
				name: slug.charAt(0).toUpperCase() + slug.slice(1).replace(/-/g, ' '),
				description: ''
			})
			.returning()
			.get()
	);
}

/**
 * Records a revision that was reviewed before it reached Memoria, in git. It
 * becomes current and served at once. Returns what happened.
 */
function recordReviewed(
	author: User,
	f: LocalFile,
	spaceId: number,
	message: (isNew: boolean) => string,
	opts: { file?: string; approve?: boolean; keepTranslations?: boolean } = {}
): 'created' | 'updated' | 'unchanged' {
	let e = getEntryBySlug(f.slug);
	if (e && (e.kind !== f.kind || e.spaceId !== spaceId)) {
		e = db.update(entry).set({ kind: f.kind, spaceId }).where(eq(entry.id, e.id)).returning().get();
	}
	const current = e ? revisionById(e.currentRevisionId) : null;
	// A translation the files do not have is kept, if asked: it may have been written here.
	const content = settleTranslations(
		f.kind,
		{
			...f.content,
			translations: {
				...(opts.keepTranslations ? current?.translations : {}),
				...f.content.translations
			}
		},
		current ? contentOf(current) : null
	);
	const hash = hashContent(f.kind, content);
	// The hash covers the kind, so an unchanged hash means nothing to record.
	if (current?.hash === hash && e?.reviewedRevisionId === current.id) return 'unchanged';
	const isNew = !e;
	e ??= db
		.insert(entry)
		.values({ slug: f.slug, kind: f.kind, spaceId, createdBy: author.id })
		.returning()
		.get();
	const number =
		(db
			.select({ n: max(revision.number) })
			.from(revision)
			.where(eq(revision.entryId, e.id))
			.get()?.n ?? 0) + 1;
	const now = new Date();
	const tokens = countTokens(
		toMarkdown(f.kind, content, {
			slug: f.slug,
			kind: f.kind,
			space: f.space,
			number,
			hash,
			reviewers: opts.approve ? [author.handle] : [],
			file: opts.file
		})
	);
	const entryId = e.id;
	const previous = e.currentRevisionId;
	db.transaction((tx) => {
		const r = tx
			.insert(revision)
			.values({
				entryId,
				number,
				parentId: previous,
				authorId: author.id,
				status: 'current',
				message: message(isNew),
				...content,
				hash,
				tokens,
				lint: f.findings,
				publishedAt: now,
				reviewedAt: now
			})
			.returning()
			.get();
		if (previous)
			tx.update(revision)
				.set({ status: 'superseded', closedAt: now })
				.where(eq(revision.id, previous))
				.run();
		// Revisions proposed on the instance meanwhile are moot: the repository wins.
		tx.update(revision)
			.set({ status: 'superseded', closedAt: now })
			.where(and(eq(revision.entryId, entryId), eq(revision.status, 'pending')))
			.run();
		if (opts.approve)
			tx.insert(review)
				.values({
					revisionId: r.id,
					reviewerId: author.id,
					verdict: 'approve',
					comment: 'Reviewed in git, before the merge.'
				})
				.run();
		tx.update(entry)
			.set({ currentRevisionId: r.id, reviewedRevisionId: r.id, suspendedAt: null })
			.where(eq(entry.id, entryId))
			.run();
	});
	syncLinks(entryId);
	syncSearch(entryId);
	return isNew ? 'created' : 'updated';
}

/**
 * Local mode: makes the index match the files. What is in a file is current
 * and served, since git did the reviewing; an entry whose file is gone is dropped.
 */
export function applyLocalFiles(
	author: User,
	files: LocalFile[],
	messages: Record<string, string> = {}
) {
	const wanted = new Set(files.map((f) => f.slug));
	for (const e of db.select().from(entry).all()) {
		if (wanted.has(e.slug)) continue;
		db.delete(entry).where(eq(entry.id, e.id)).run();
		syncSearch(e.id);
	}
	for (const f of files)
		recordReviewed(
			author,
			f,
			localSpace(f.space).id,
			(isNew) => messages[f.file] ?? (isNew ? `Read from ${f.file}` : `Changed in ${f.file}`),
			{ file: `${localConfig().dir}/${f.file}` }
		);

	// Spaces exist only through their files, besides the default one.
	const used = new Set(
		db
			.select({ id: entry.spaceId })
			.from(entry)
			.all()
			.map((r) => r.id)
	);
	for (const sp of db.select().from(space).all())
		if (sp.slug !== DEFAULT_SPACE && !used.has(sp.id))
			db.delete(space).where(eq(space.id, sp.id)).run();
}

/* ---------------------------------------------------------- repository sync */

/** The account a space's repository syncs as. Its tokens can only sync that space. */
export function syncUserOf(spaceId: number) {
	return (
		db
			.select()
			.from(user)
			.where(eq(user.providerUserId, `sync:${spaceId}`))
			.get() ?? null
	);
}

export function ensureSyncUser(sp: Space): User {
	const found = syncUserOf(sp.id);
	if (found) return found;
	let handle = `git-${sp.slug}`.slice(0, 32);
	for (let i = 2; db.select({ id: user.id }).from(user).where(eq(user.handle, handle)).get(); i++)
		handle = `git-${sp.slug}`.slice(0, 29) + `-${i}`;
	return db
		.insert(user)
		.values({
			provider: 'system',
			providerUserId: `sync:${sp.id}`,
			handle,
			providerHandle: handle,
			name: `Git sync of ${sp.name}`,
			role: 'member'
		})
		.returning()
		.get();
}

/**
 * Brings a space in line with the files of a repository's .memoria/ folder,
 * sent by its CI after a merge: what changed becomes current and reviewed,
 * since the review happened in git. Entries the files no longer have
 * are reported, not removed.
 */
export function applySync(syncUser: User, sp: Space, files: LocalFile[], message: string) {
	const created: string[] = [];
	const updated: string[] = [];
	const problems: { file: string; message: string; details: string[] }[] = [];
	let unchanged = 0;
	for (const f of files) {
		const existing = getEntryBySlug(f.slug);
		if (existing && existing.spaceId !== sp.id) {
			problems.push({
				file: f.file,
				message: `“${f.slug}” belongs to another space on this instance.`,
				details: []
			});
			continue;
		}
		const outcome = recordReviewed(syncUser, f, sp.id, () => message, {
			approve: true,
			keepTranslations: true
		});
		if (outcome === 'created') created.push(f.slug);
		else if (outcome === 'updated') updated.push(f.slug);
		else unchanged++;
	}
	const sent = new Set(files.map((f) => f.slug));
	const missing = db
		.select({ slug: entry.slug })
		.from(entry)
		.where(and(eq(entry.spaceId, sp.id), eq(entry.createdBy, syncUser.id)))
		.all()
		.map((r) => r.slug)
		.filter((slug) => !sent.has(slug));
	return { created, updated, unchanged, missing, problems };
}
