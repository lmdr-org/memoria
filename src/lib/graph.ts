// Layouts for the graphs of projects, computed on the server and drawn as SVG.
// No force simulation: positions follow from the relations, so the same data
// always gives the same picture, and a reader can learn where things sit.

export interface GraphProject {
	slug: string;
	title: string;
	summary: string;
	partOf: string | null;
	uses: { project: string; note: string }[];
	/** Open tasks in its plans: shown beside its name. */
	open?: number;
}

export interface PlacedNode {
	slug: string;
	title: string;
	summary: string;
	x: number;
	y: number;
	w: number;
	lane: string;
	open: number;
	/** Not a project datasheet: named by a relation only. */
	missing?: boolean;
}

export interface PlacedEdge {
	from: string;
	to: string;
	note: string;
	d: string;
	kind: 'uses' | 'link' | 'plan';
}

export interface Lane {
	id: string;
	/** The suite's title, or "Standalone". */
	label: string;
	/** The suite's own datasheet, when there is one. */
	slug: string | null;
	y: number;
	h: number;
}

export interface ProjectsLayout {
	width: number;
	height: number;
	gutter: number;
	columns: number;
	lanes: Lane[];
	nodes: PlacedNode[];
	edges: PlacedEdge[];
}

export const ROW = 30;
const COL_W = 176;
const COL_GAP = 84;
const GUTTER = 150;
const LANE_PAD = 14;

export const STANDALONE = '-';

/** A curve from the end of one row to the start of another, left to right. */
function curve(x1: number, y1: number, x2: number, y2: number) {
	const dx = Math.max(24, (x2 - x1) / 2);
	return `M${x1} ${y1} C${x1 + dx} ${y1} ${x2 - dx} ${y2} ${x2} ${y2}`;
}

/**
 * Every project in one picture. Rows of the picture are suites (a project's
 * `part of`), so a suite's members read together; columns go from what nobody
 * builds on (apps, at the left) to what everything builds on (at the right),
 * so every `uses` edge runs rightwards.
 */
export function layoutProjects(input: GraphProject[]): ProjectsLayout {
	const bySlug = new Map(input.map((p) => [p.slug, p]));
	// A project others are part of is drawn as their lane, not as a node.
	const suites = new Set(input.map((p) => p.partOf).filter((s): s is string => !!s));
	const nodes = new Map<string, GraphProject & { missing?: boolean }>();
	for (const p of input) if (!suites.has(p.slug)) nodes.set(p.slug, p);
	// A project named by a relation but without a datasheet still gets a place.
	for (const p of input)
		for (const u of p.uses)
			if (!nodes.has(u.project) && !suites.has(u.project))
				nodes.set(u.project, {
					slug: u.project,
					title: u.project,
					summary: 'No datasheet yet.',
					partOf: null,
					uses: [],
					missing: true
				});

	const edges = [...nodes.values()].flatMap((p) =>
		p.uses
			.filter((u) => nodes.has(u.project) && u.project !== p.slug)
			.map((u) => ({ from: p.slug, to: u.project, note: u.note }))
	);
	const dependents = new Map<string, string[]>();
	for (const e of edges) dependents.set(e.to, [...(dependents.get(e.to) ?? []), e.from]);

	// Column: 0 for what nothing uses, else one past the furthest that uses it.
	const col = new Map<string, number>();
	const visiting = new Set<string>();
	const colOf = (slug: string): number => {
		const known = col.get(slug);
		if (known !== undefined) return known;
		if (visiting.has(slug)) return 0; // a cycle: break it here
		visiting.add(slug);
		const c = Math.max(-1, ...(dependents.get(slug) ?? []).map(colOf)) + 1;
		visiting.delete(slug);
		col.set(slug, c);
		return c;
	};
	for (const slug of nodes.keys()) colOf(slug);
	const columns = Math.max(0, ...col.values()) + 1;

	// Lanes: suites by size, then the projects that belong to none.
	const laneOf = (p: GraphProject) => (p.partOf && suites.has(p.partOf) ? p.partOf : STANDALONE);
	const laneIds = [...new Set([...nodes.values()].map(laneOf))].sort((a, b) => {
		if (a === STANDALONE) return 1;
		if (b === STANDALONE) return -1;
		const size = (l: string) => [...nodes.values()].filter((p) => laneOf(p) === l).length;
		return size(b) - size(a) || a.localeCompare(b);
	});

	// Order inside each cell (lane × column): by the average row of the
	// neighbours, a few sweeps each way, starting from alphabetical order.
	const cells = new Map<string, string[]>();
	const cellKey = (lane: string, c: number) => `${lane}\u0000${c}`;
	for (const p of [...nodes.values()].sort((a, b) => a.slug.localeCompare(b.slug))) {
		const k = cellKey(laneOf(p), col.get(p.slug)!);
		cells.set(k, [...(cells.get(k) ?? []), p.slug]);
	}
	const laneHeight = (lane: string) =>
		Math.max(
			1,
			...Array.from({ length: columns }, (_, c) => cells.get(cellKey(lane, c))?.length ?? 0)
		);
	const laneTop = new Map<string, number>();
	let y = 0;
	for (const l of laneIds) {
		laneTop.set(l, y);
		y += laneHeight(l) * ROW + LANE_PAD * 2;
	}
	const rowOf = (slug: string) => {
		const p = nodes.get(slug)!;
		const lane = laneOf(p);
		const list = cells.get(cellKey(lane, col.get(slug)!))!;
		return laneTop.get(lane)! + LANE_PAD + list.indexOf(slug) * ROW;
	};
	const neighbours = new Map<string, string[]>();
	for (const e of edges) {
		neighbours.set(e.from, [...(neighbours.get(e.from) ?? []), e.to]);
		neighbours.set(e.to, [...(neighbours.get(e.to) ?? []), e.from]);
	}
	for (let sweep = 0; sweep < 6; sweep++) {
		const order = sweep % 2 ? [...Array(columns).keys()].reverse() : [...Array(columns).keys()];
		for (const c of order)
			for (const lane of laneIds) {
				const k = cellKey(lane, c);
				const list = cells.get(k);
				if (!list || list.length < 2) continue;
				const at = new Map(list.map((s, i) => [s, i]));
				const score = (s: string) => {
					const ns = (neighbours.get(s) ?? []).filter((n) => col.get(n) !== c);
					return ns.length ? ns.reduce((sum, n) => sum + rowOf(n), 0) / ns.length : Infinity;
				};
				const scores = new Map(list.map((s) => [s, score(s)]));
				list.sort((a, b) => {
					const sa = scores.get(a)!;
					const sb = scores.get(b)!;
					if (sa === sb || (!Number.isFinite(sa) && !Number.isFinite(sb)))
						return at.get(a)! - at.get(b)!;
					return sa - sb;
				});
			}
	}

	const xOf = (slug: string) => GUTTER + col.get(slug)! * (COL_W + COL_GAP);
	const sorted = [...nodes.values()].sort((a, b) => a.slug.localeCompare(b.slug));
	const placed: PlacedNode[] = sorted.map((p) => ({
		slug: p.slug,
		title: p.title,
		summary: p.summary,
		x: xOf(p.slug),
		y: rowOf(p.slug),
		w: COL_W,
		lane: laneOf(p),
		open: p.open ?? 0,
		...(p.missing ? { missing: true } : {})
	}));
	const at = new Map(placed.map((n) => [n.slug, n]));
	const mid = ROW / 2;
	return {
		width: GUTTER + columns * COL_W + (columns - 1) * COL_GAP,
		height: y,
		gutter: GUTTER,
		columns,
		lanes: laneIds.map((id) => ({
			id,
			label: id === STANDALONE ? 'Standalone' : (bySlug.get(id)?.title ?? id),
			slug: id === STANDALONE ? null : bySlug.has(id) ? id : null,
			y: laneTop.get(id)!,
			h: laneHeight(id) * ROW + LANE_PAD * 2
		})),
		nodes: placed,
		edges: [...edges]
			.sort((a, b) => a.from.localeCompare(b.from) || a.to.localeCompare(b.to))
			.map((e) => {
				const a = at.get(e.from)!;
				const b = at.get(e.to)!;
				return {
					...e,
					kind: 'uses' as const,
					d: curve(a.x + a.w, a.y + mid, b.x, b.y + mid)
				};
			})
	};
}

/* --------------------------------------------------------- one project */

export interface ProjectEntry {
	slug: string;
	kind: string;
	about: string | null;
	title: string;
	/** Plans: open and total tasks. */
	open?: number;
	total?: number;
	stage?: string | null;
}

export interface ProjectGraphInput {
	project: GraphProject;
	all: GraphProject[];
	entries: ProjectEntry[];
	/** [[links]] from this project's entries, to any entry. */
	links: { from: string; to: string; toProject: string | null }[];
	/** Plans' tasks done in other projects. */
	touches: { plan: string; project: string; open: number }[];
}

export interface EntryGroup {
	label: string;
	y: number;
}

export interface ProjectLayout {
	width: number;
	height: number;
	columns: { x: number; label: string }[];
	center: PlacedNode;
	left: PlacedNode[];
	right: PlacedNode[];
	entries: (PlacedNode & { kind: string; stage?: string | null; total?: number })[];
	groups: EntryGroup[];
	edges: PlacedEdge[];
}

const GROUPS: { label: string; test: (e: ProjectEntry) => boolean }[] = [
	{ label: 'Plans', test: (e) => e.kind === 'plan' },
	{ label: 'Features', test: (e) => e.kind === 'datasheet' && e.about !== 'domain' },
	{ label: 'Domains', test: (e) => e.kind === 'datasheet' && e.about === 'domain' },
	{ label: 'Articles', test: (e) => e.kind === 'article' },
	{ label: 'Standards', test: (e) => e.kind === 'standard' },
	{ label: 'Recipes', test: (e) => e.kind === 'recipe' },
	{ label: 'Skills', test: (e) => e.kind === 'skill' }
];

/**
 * One project and what is around it: on the left, the projects that build on
 * it; in the middle, the project and its own entries; on the right, what it
 * builds on and what its entries link to or its plans reach into.
 */
export function layoutProject(input: ProjectGraphInput): ProjectLayout {
	const { project: p, all } = input;
	const byslug = new Map(all.map((x) => [x.slug, x]));
	// The middle column is wider: it names entries by their titles.
	const W = 200;
	const CW = 340;
	const GAP = 120;
	const xs = [0, W + GAP, W + GAP + CW + GAP];

	const leftSlugs = [
		...new Set([
			...all.filter((x) => x.uses.some((u) => u.project === p.slug)).map((x) => x.slug),
			...all.filter((x) => x.partOf === p.slug).map((x) => x.slug)
		])
	].filter((s) => s !== p.slug);
	const rightSlugs = [
		...new Set([
			...p.uses.map((u) => u.project),
			...(p.partOf ? [p.partOf] : []),
			...input.links.map((l) => l.toProject).filter((s): s is string => !!s),
			...input.touches.map((t) => t.project)
		])
	].filter((s) => s !== p.slug && !leftSlugs.includes(s));

	const node = (slug: string, x: number, y: number, w = W): PlacedNode => {
		const g = byslug.get(slug);
		return {
			slug,
			title: g?.title ?? slug,
			summary: g?.summary ?? 'No datasheet yet.',
			x,
			y,
			w,
			lane: '',
			open: g?.open ?? 0,
			...(g ? {} : { missing: true })
		};
	};

	// The middle column: the project, then its entries under group labels.
	const center = node(p.slug, xs[1], 0, CW);
	const placedEntries: ProjectLayout['entries'] = [];
	const groups: EntryGroup[] = [];
	let y = ROW + 18;
	for (const g of GROUPS) {
		const list = input.entries.filter(g.test);
		if (!list.length) continue;
		groups.push({ label: g.label, y: y + 12 });
		y += 22;
		for (const e of list) {
			placedEntries.push({
				slug: e.slug,
				// Long titles are cut to the column; the whole one is in the tooltip.
				title: e.title.length > 46 ? `${e.title.slice(0, 44).trimEnd()}…` : e.title,
				summary: e.title,
				x: xs[1] + 16,
				y,
				w: CW - 16,
				lane: '',
				open: e.open ?? 0,
				kind: e.kind,
				stage: e.stage,
				total: e.total
			});
			y += ROW;
		}
		y += 8;
	}
	const middleHeight = y;

	const stack = (slugs: string[], x: number) =>
		[...slugs].sort().map((s, i) => node(s, x, i * ROW));
	const left = stack(leftSlugs, xs[0]);
	const right = stack(rightSlugs, xs[2]);
	const at = new Map([...left, ...right, center, ...placedEntries].map((n) => [n.slug, n]));
	const mid = ROW / 2;
	const edges: PlacedEdge[] = [];
	const add = (from: string, to: string, kind: PlacedEdge['kind'], note = '') => {
		const a = at.get(from);
		const b = at.get(to);
		if (!a || !b || edges.some((e) => e.from === from && e.to === to)) return;
		// A plan can reach into a project that depends on this one: leftwards.
		const d =
			b.x < a.x
				? curve(b.x + b.w, b.y + mid, a.x, a.y + mid)
				: curve(a.x + a.w, a.y + mid, b.x, b.y + mid);
		edges.push({ from, to, kind, note, d });
	};
	for (const l of left) {
		const x = byslug.get(l.slug);
		const u = x?.uses.find((r) => r.project === p.slug);
		add(l.slug, p.slug, 'uses', u ? u.note : 'part of it');
	}
	for (const u of p.uses) add(p.slug, u.project, 'uses', u.note);
	if (p.partOf) add(p.slug, p.partOf, 'uses', 'part of it');
	for (const l of input.links) if (l.toProject) add(l.from, l.toProject, 'link');
	for (const t of input.touches)
		add(t.plan, t.project, 'plan', `${t.open} open task${t.open === 1 ? '' : 's'}`);
	const height = Math.max(middleHeight, ...[...left, ...right].map((n) => n.y + ROW));
	return {
		width: xs[2] + W,
		height,
		columns: [
			{ x: xs[0], label: 'Depends on it' },
			{ x: xs[1], label: 'This project' },
			{ x: xs[2], label: 'It depends on or reaches' }
		],
		center,
		left,
		right,
		entries: placedEntries,
		groups,
		edges
	};
}
