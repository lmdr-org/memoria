import { listPlans, projectRelations } from '#lib/server/entries.ts';
import { renderTask, taskAction } from '#lib/server/taskAction.ts';
import { LOCAL } from '#lib/server/local/mode.ts';
import { isOpenStage } from '#lib/entry.ts';
import type { Actions, PageServerLoad } from './$types';

/** How long a ticked task stays listed under "Done lately". */
const RECENT_DAYS = 14;

export const load: PageServerLoad = ({ url, locals }) => {
	const me = locals.user && !LOCAL ? locals.user.handle : null;
	const asked = url.searchParams.get('who') ?? '';
	// "me" means the viewer; anyone else is named by handle.
	const who = asked === 'me' ? (me ?? '') : asked.replace(/^@/, '').toLowerCase();
	const project = url.searchParams.get('project')?.trim().toLowerCase() || null;
	const titles = new Map(projectRelations().map((p) => [p.slug, p.title]));
	const since = new Date(Date.now() - RECENT_DAYS * 86_400_000).toISOString().slice(0, 10);

	const plans = listPlans().filter((p) => isOpenStage(p.stage));
	type Row = ReturnType<typeof renderTask> & { plan: { slug: string; title: string } };
	const groups = new Map<
		string,
		{ plans: Map<string, { plan: (typeof plans)[number]; tasks: Row[] }> }
	>();
	const done: (Row & { projectOf: string })[] = [];
	const people = new Set<string>();
	const projects = new Set<string>();
	let open = 0;
	for (const pl of plans) {
		for (const t of pl.tasks) {
			// A plan reads as a whole, under its project; a task done elsewhere says where.
			const where = pl.project ?? '';
			if (t.who && t.who !== 'agent') people.add(t.who);
			if (where) projects.add(where);
			if (t.project) projects.add(t.project);
			if (project && where !== project && t.project !== project) continue;
			if (who && (who === 'nobody' ? t.who !== '' : t.who !== who)) continue;
			const row = { ...renderTask(t), plan: { slug: pl.slug, title: pl.title } };
			if (t.done) {
				if (t.doneOn && t.doneOn >= since) done.push({ ...row, projectOf: where });
				continue;
			}
			open++;
			const g = groups.get(where) ?? { plans: new Map() };
			const inPlan = g.plans.get(pl.slug) ?? { plan: pl, tasks: [] };
			inPlan.tasks.push(row);
			g.plans.set(pl.slug, inPlan);
			groups.set(where, g);
		}
	}
	return {
		me,
		who: asked,
		project,
		open,
		people: [...people].sort(),
		projects: [...projects].sort().map((slug) => ({ slug, title: titles.get(slug) ?? slug })),
		groups: [...groups]
			.sort(([a], [b]) => (titles.get(a) ?? a).localeCompare(titles.get(b) ?? b))
			.map(([slug, g]) => ({
				slug,
				title: slug ? (titles.get(slug) ?? slug) : 'No project',
				plans: [...g.plans.values()].map(({ plan, tasks }) => ({
					slug: plan.slug,
					title: plan.title,
					target: plan.target,
					stage: plan.stage,
					unreviewed: plan.unreviewed,
					done: plan.tasks.filter((t) => t.done).length,
					total: plan.tasks.length,
					tasks
				}))
			})),
		done: done.sort((a, b) => (b.doneOn ?? '').localeCompare(a.doneOn ?? '')),
		recentDays: RECENT_DAYS
	};
};

export const actions = { task: taskAction } satisfies Actions;
