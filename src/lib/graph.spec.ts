import { describe, expect, it } from 'vitest';
import { layoutProjects, layoutProject, type GraphProject } from './graph.ts';

const p = (slug: string, uses: string[] = [], partOf: string | null = null): GraphProject => ({
	slug,
	title: slug,
	summary: '',
	partOf,
	uses: uses.map((project) => ({ project, note: '' }))
});

const PROJECTS = [
	p('suite'),
	p('atlas', ['core', 'infra'], 'suite'),
	p('atlas-app', ['atlas'], 'suite'),
	p('boards', ['core', 'infra'], 'suite'),
	p('core', [], 'suite'),
	p('infra'),
	p('depot')
];

describe('the graph of projects', () => {
	const g = layoutProjects(PROJECTS);
	const at = (slug: string) => g.nodes.find((n) => n.slug === slug)!;

	it('draws a suite as a lane, not as a node', () => {
		expect(g.nodes.map((n) => n.slug).sort()).toEqual(
			['atlas', 'atlas-app', 'boards', 'core', 'depot', 'infra'].sort()
		);
		expect(g.lanes.map((l) => l.id)).toEqual(['suite', '-']);
		expect(at('atlas').lane).toBe('suite');
		expect(at('infra').lane).toBe('-');
	});

	it('runs every edge rightwards', () => {
		for (const e of g.edges) expect(at(e.to).x).toBeGreaterThan(at(e.from).x);
		// What nothing uses sits in the first column.
		expect(at('atlas-app').x).toBe(at('depot').x);
		expect(at('core').x).toBeGreaterThan(at('atlas').x);
	});

	it('places a project named only by a relation', () => {
		const h = layoutProjects([...PROJECTS, p('missatger', ['pocketbase'])]);
		expect(h.nodes.find((n) => n.slug === 'pocketbase')?.missing).toBe(true);
	});

	it('survives a cycle', () => {
		const c = layoutProjects([p('a', ['b']), p('b', ['a'])]);
		expect(c.nodes).toHaveLength(2);
	});

	it('is the same picture every time', () => {
		expect(layoutProjects([...PROJECTS].reverse())).toEqual(g);
	});
});

describe('one project and what is around it', () => {
	it('puts dependents left, dependencies right, its entries in the middle', () => {
		const g = layoutProject({
			project: PROJECTS[4],
			all: PROJECTS,
			entries: [{ slug: 'core-sso', kind: 'plan', about: null, title: 'SSO', open: 2, total: 3 }],
			links: [],
			touches: [{ plan: 'core-sso', project: 'boards', open: 2 }]
		});
		expect(g.left.map((n) => n.slug)).toEqual(['atlas', 'boards']);
		expect(g.right.map((n) => n.slug)).toEqual(['suite']);
		expect(g.entries.map((n) => n.slug)).toEqual(['core-sso']);
		// boards is on the left, as it uses core: the plan reaches it there.
		const plan = g.edges.find((e) => e.kind === 'plan')!;
		expect(plan.to).toBe('boards');
		expect(plan.d.startsWith(`M${g.left[0].x + g.left[0].w} `)).toBe(true);
	});
});
