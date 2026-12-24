import { error, fail, redirect } from '@sveltejs/kit';
import {
	ActionError,
	approversByRevision,
	approversLabel,
	canApprove,
	mayReviewOwn,
	contentOf,
	getEntryPage,
	isSyncAccount,
	localPath,
	projectMembers,
	projectRelations,
	quorumFor,
	reportEntry,
	stateOf,
	titleOf,
	translatedInto
} from '#lib/server/entries.ts';
import { changedFields } from '#lib/server/diff.ts';
import { renderArticle } from '#lib/server/article.ts';
import { renderTask, taskAction } from '#lib/server/taskAction.ts';
import { countTokens, originalHash } from '#lib/server/content.ts';
import { readingLang } from '#lib/server/lang.ts';
import {
	frenchSpaces,
	renderInline,
	renderMarkdown,
	renderSteps,
	resolveWikiLinks
} from '#lib/server/markdown.ts';
import {
	applyTranslation,
	formatDate,
	isTranslationLang,
	sectionId,
	translatable,
	type EntryContent,
	type Lang,
	type TranslationLang
} from '#lib/entry.ts';
import type { Actions, PageServerLoad } from './$types';

const LANG_BY_EXT: Record<string, string> = {
	ts: 'ts',
	js: 'js',
	mjs: 'js',
	json: 'json',
	yml: 'yaml',
	yaml: 'yaml',
	toml: 'toml',
	sh: 'sh',
	css: 'css',
	html: 'html',
	svelte: 'svelte',
	kt: 'kotlin',
	kts: 'kotlin',
	rs: 'rust',
	py: 'python',
	ini: 'ini',
	conf: 'ini',
	md: 'md',
	sql: 'sql',
	xml: 'xml',
	dockerfile: 'dockerfile',
	gradle: 'groovy'
};

export const load: PageServerLoad = (event) => {
	const { params, url, locals } = event;
	const lang = readingLang(event);
	const raw = url.searchParams.get('rev');
	const number = raw ? Number(raw.replace(/^r/, '')) : undefined;
	const found = getEntryPage(
		params.slug,
		number !== undefined && Number.isInteger(number) ? number : undefined
	);
	if (!found) error(404, raw ? `This entry has no revision ${raw}.` : 'No entry uses this slug.');

	const {
		entry: e,
		space,
		owners,
		revision: r,
		current,
		reviewed,
		previous,
		history,
		reviews,
		pending,
		backlinks
	} = found;
	const original = contentOf(r);
	// People read the translation into their language when there is one.
	const inLang = (x: EntryContent): EntryContent | null => {
		const t = lang !== 'en' && translatable(e.kind) ? x.translations[lang] : undefined;
		return t ? applyTranslation(x, t) : null;
	};
	const c = inLang(original) ?? original;
	const shown: Lang = c === original ? 'en' : lang;
	const t = shown === 'en' ? null : original.translations[shown as Exclude<Lang, 'en'>]!;
	const before = previous ? contentOf(previous) : null;
	const now = t ? originalHash(e.kind, original) : null;
	// A translation made from an older text: the revision it follows, if it is still on record.
	const from =
		t && t.source !== now
			? (history.find((h) => originalHash(e.kind, contentOf(h)) === t.source) ?? null)
			: null;
	const approvers = approversByRevision(history.map((h) => h.id));
	const objections = reviews.filter((v) => v.verdict === 'object').length;
	const title = (slug: string) => titleOf(slug, shown);
	const typo = shown === 'fr' ? frenchSpaces : (s: string) => s;
	const html = (s: string) => typo(resolveWikiLinks(renderMarkdown(s), title));
	const inline = (s: string) => typo(resolveWikiLinks(renderInline(s), title));
	const steps = renderSteps(c.steps);
	const awaiting = r.status === 'pending' || (r.status === 'current' && !r.reviewedAt);

	return {
		slug: e.slug,
		kind: e.kind,
		space: { slug: space.slug, name: space.name },
		// Local mode: the file it is read from, and whether the editor just wrote it.
		file: localPath(e.slug),
		// Synced from a repository: written and reviewed in git, filed by the space's sync account.
		merged: isSyncAccount(history.find((h) => h.id === r.id)!.author),
		// The file the editor just wrote: the entry's, or its translation's.
		saved: url.searchParams.has('saved')
			? (localPath(
					e.slug,
					isTranslationLang(url.searchParams.get('saved'))
						? (url.searchParams.get('saved') as TranslationLang)
						: undefined
				) ?? localPath(e.slug))
			: null,
		owners: owners.map((o) => o.handle),
		state: stateOf(e, r, objections),
		served: !!e.reviewedRevisionId && !e.suspendedAt,
		agentsGet: reviewed && !e.suspendedAt ? { number: reviewed.number } : null,
		quorum: quorumFor(e.kind),
		approversLabel: approversLabel(e),
		viewerCanApprove:
			!!locals.user &&
			canApprove(locals.user, e) &&
			(locals.user.id !== r.authorId || mayReviewOwn(r.authorId, e)),
		awaiting,
		revision: {
			id: r.id,
			number: r.number,
			status: r.status,
			hash: r.hash,
			tokens: r.tokens,
			date: formatDate(r.publishedAt ?? r.createdAt),
			author: history.find((h) => h.id === r.id)!.author.handle
		},
		current: current ? { number: current.number } : null,
		previous: previous ? { number: previous.number } : null,
		// Change bars compare like with like: a translation with the one before it.
		changed:
			shown === 'en'
				? [...changedFields(e.kind, before, c)]
				: before && inLang(before)
					? [...changedFields(e.kind, inLang(before), c)]
					: [],
		// The language this sheet is read in, the one asked for, and those it has.
		lang: shown,
		asked: lang,
		translatable: translatable(e.kind),
		langs: translatedInto(e.kind, r),
		translation: t
			? {
					behind: t.source !== now,
					from: from ? { number: from.number } : null
				}
			: null,
		approvals: reviews.filter((v) => v.verdict === 'approve').length,
		objections,
		reviewers: approvers.get(r.id) ?? [],
		title: typo(c.title),
		summary: typo(c.summary),
		tags: c.tags,
		environment: c.environment,
		verifiedOn: c.verifiedOn,
		// A standard is in force from the day its first revision was reviewed.
		inForceSince: (() => {
			const first = [...history].reverse().find((h) => h.reviewedAt);
			return first ? formatDate(first.reviewedAt) : null;
		})(),
		trigger: inline(c.trigger),
		steps: {
			intro: resolveWikiLinks(steps.intro, titleOf),
			items: steps.items.map((i) => resolveWikiLinks(i, titleOf)),
			outro: resolveWikiLinks(steps.outro, titleOf)
		},
		verify: html(c.verify),
		pitfalls: c.pitfalls.map((p) => ({
			symptom: inline(p.symptom),
			cause: inline(p.cause),
			fix: html(p.fix)
		})),
		rules: c.rules.map((rule) => ({ level: rule.level, html: html(rule.text) })),
		examples: html(c.examples),
		// Datasheets, and any entry that belongs to a project.
		about: c.about,
		project: c.project ? { slug: c.project, title: titleOf(c.project, lang) } : null,
		facts: c.facts.map(inline),
		codeMap: c.codeMap.map((x) => ({ path: x.path, note: typo(x.note) })),
		glossary: c.glossary.map((t) => ({ term: typo(t.term), html: inline(t.definition) })),
		docSections: c.sections.map((x) => ({
			id: sectionId(x.title),
			title: typo(x.title),
			html: html(x.body),
			tokens: countTokens(x.body)
		})),
		// Articles and plans: the lead, then a numbered section per ## part.
		article: e.kind === 'article' || e.kind === 'plan' ? renderArticle(c.body, shown) : null,
		members: e.kind === 'datasheet' && c.about === 'project' ? projectMembers(e.slug, lang) : [],
		plan:
			e.kind === 'plan'
				? {
						stage: c.stage,
						target: c.target,
						tasks: c.tasks.map(renderTask),
						done: c.tasks.filter((t) => t.done).length,
						touches: [...new Set(c.tasks.map((t) => t.project).filter((x) => !!x))] as string[]
					}
				: null,
		// Project datasheets: how the project is tied to the others.
		relations:
			e.kind === 'datasheet' && c.about === 'project'
				? (() => {
						const all = projectRelations();
						const name = (slug: string) => titleOf(slug, lang);
						return {
							partOf: c.partOf ? { slug: c.partOf, title: name(c.partOf) } : null,
							uses: c.uses.map((x) => ({
								slug: x.project,
								title: name(x.project),
								note: typo(x.note)
							})),
							usedBy: all
								.filter((p) => p.uses.some((u) => u.project === e.slug))
								.map((p) => ({
									slug: p.slug,
									title: name(p.slug),
									note: typo(p.uses.find((u) => u.project === e.slug)!.note)
								})),
							madeOf: all
								.filter((p) => p.partOf === e.slug)
								.map((p) => ({ slug: p.slug, title: name(p.slug), note: '' }))
						};
					})()
				: null,
		files: c.files.map((f) => {
			const ext = f.path.split('.').pop()?.toLowerCase() ?? '';
			const lang =
				LANG_BY_EXT[ext] ?? (f.path.toLowerCase().endsWith('dockerfile') ? 'dockerfile' : 'text');
			const fence = f.content.includes('```') ? '~~~~' : '```';
			return {
				path: f.path,
				tokens: countTokens(f.content),
				html: renderMarkdown(`${fence}${lang}\n${f.content.replace(/\n$/, '')}\n${fence}`)
			};
		}),
		notes: html(c.notes),
		backlinks,
		history: history.map((h) => ({
			id: h.id,
			number: h.number,
			status: stateOf(e, h),
			message: h.message,
			hash: h.hash,
			createdAt: h.createdAt,
			publishedAt: h.publishedAt,
			author: { handle: h.author.handle },
			reviewers: approvers.get(h.id) ?? [],
			ticks: e.kind === 'plan' && !!h.reviewedAt && !approvers.get(h.id)?.length
		})),
		pending: pending.map((p) => ({ id: p.id, number: p.number, author: p.author.handle }))
	};
};

export const actions = {
	task: taskAction,
	report: async ({ request, locals, params }) => {
		if (!locals.user) redirect(303, `/login?next=/e/${params.slug}`);
		const reason = String((await request.formData()).get('reason') ?? '');
		try {
			const { suspended } = reportEntry(locals.user, params.slug, reason);
			return {
				reported: suspended
					? 'Reported. Your report takes this entry away from agents until an admin checks it.'
					: 'Reported. An admin will check it.'
			};
		} catch (err) {
			if (err instanceof ActionError) return fail(err.status, { reportError: err.message, reason });
			throw err;
		}
	}
} satisfies Actions;
