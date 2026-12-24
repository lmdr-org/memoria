import { describe, expect, it } from 'vitest';
import { parseMemoriaMarkdown, serializeMemoriaMarkdown, unusedSections } from './memoria-md.ts';
import { parseContent } from './content.ts';
import { emptyContent, type EntryContent } from '#lib/entry.ts';

const skill: EntryContent = {
	title: 'Scaffold: a SvelteKit app | with Tauri',
	summary:
		'Creates the project, wires the Rust side and the mobile targets, and ships the CI files.',
	environment: [
		{ component: 'Tauri', version: '2.x', note: 'desktop | mobile' },
		{ component: 'Node', version: '24' }
	],
	trigger: 'Use when someone asks for a desktop or mobile app built with SvelteKit.',
	steps:
		'1. Run the scaffold:\n\n   ```sh\n   pnpm create tauri-app\n   ```\n\n2. Check it.\n\n## Not a section\n\nStill the steps.',
	verify: '`pnpm tauri dev` opens a window.',
	pitfalls: [
		{
			symptom: 'The window is blank',
			cause: 'The adapter is not static.',
			fix: 'Use adapter-static:\n\n```js\nimport adapter from "@sveltejs/adapter-static";\n```'
		}
	],
	rules: [],
	examples: '',
	files: [
		{ path: 'templates/ci.yml', content: 'build:\n  script: pnpm build\n' },
		{ path: 'README.md', content: 'Fences inside:\n\n```sh\nls\n```\n\n## File: not/a/file\n' }
	],
	notes: 'See [[sveltekit-static]].',
	tags: ['sveltekit', 'tauri'],
	verifiedOn: '2026-10-20',
	project: null,
	about: null,
	facts: [],
	codeMap: [],
	glossary: [],
	sections: [],
	body: '',
	translations: {},
	partOf: null,
	uses: [],
	target: '',
	stage: null,
	tasks: []
};

const standard: EntryContent = {
	...skill,
	title: 'Commit messages follow Conventional Commits',
	environment: [],
	trigger: '',
	steps: '',
	verify: '',
	pitfalls: [],
	files: [],
	rules: [
		{ level: 'must', text: 'Write the subject as `type(scope): summary`.' },
		{ level: 'should', text: 'Explain why.\n\nWrap at 72 characters.' },
		{ level: 'may', text: 'Leave out the scope.' }
	],
	examples: 'Do:\n\n```text\nfix(auth): refresh\n```',
	notes: 'Changelogs come from history.',
	verifiedOn: null
};

const datasheet: EntryContent = {
	...skill,
	title: 'Authentication',
	summary: 'How people and agents sign in: sessions, passwords, OAuth and API tokens.',
	environment: [{ component: 'SvelteKit', version: '3.1' }],
	trigger: '',
	steps: '',
	verify: '',
	pitfalls: [],
	files: [],
	notes: '',
	verifiedOn: null,
	project: 'memoria',
	about: 'feature',
	facts: [
		'Sessions are random tokens; only their SHA-256 is stored.',
		'Agents send `mem_…` tokens.'
	],
	codeMap: [
		{ path: 'src/lib/server/auth.ts', note: 'sessions, passwords | tokens' },
		{ path: 'src/hooks.server.ts', note: '' }
	],
	glossary: [{ term: 'Session', definition: 'A signed-in browser, valid 30 days.' }],
	sections: [
		{
			title: 'Flow',
			body: '```mermaid\nsequenceDiagram\n  Browser->>Server: POST /login\n```\n\n### Tokens\n\nSee [[memoria]].'
		},
		{ title: 'Notes', body: 'Rate limits apply.' }
	]
};

describe('Memoria Markdown', () => {
	it('round-trips an article as written: headings, code and blank lines', () => {
		const body =
			'Memoria keeps what a team knows.\n\n## Why it exists\n\nAgents forget.\n\n```sh\n# a comment\n\n\n## not a heading\n```\n\n## Using it\n\nSee [[memoria]].';
		const article: EntryContent = {
			...emptyContent(),
			title: 'Memoria, explained',
			summary: 'What Memoria is for, how it fits together and how to use it day to day.',
			tags: ['memoria'],
			project: 'memoria',
			body
		};
		const md = serializeMemoriaMarkdown('article', article, { slug: 'overview', space: 'memoria' });
		expect(md).toContain('kind: article');
		expect(md.endsWith(`---\n\n${body}\n`)).toBe(true);
		const back = parseMemoriaMarkdown(md);
		expect(back.warnings).toEqual([]);
		expect(back.kind).toBe('article');
		expect(back.content).toEqual(article);
		expect(parseContent('article', back.content).ok).toBe(true);
	});

	it('round-trips a datasheet: facts, stack, code map, glossary, sections', () => {
		const md = serializeMemoriaMarkdown('datasheet', datasheet, {
			slug: 'memoria-auth',
			space: 'memoria'
		});
		expect(md).toContain('about: feature');
		expect(md).toContain('project: memoria');
		expect(md).toContain('## Stack');
		expect(md).toContain('| `src/lib/server/auth.ts` | sessions, passwords \\| tokens |');
		const back = parseMemoriaMarkdown(md);
		expect(back.warnings).toEqual([]);
		expect(back.kind).toBe('datasheet');
		expect(back.content).toEqual(datasheet);
		expect(parseContent('datasheet', back.content).ok).toBe(true);
	});

	it('reads a hand-written datasheet without a kind, lists instead of tables', () => {
		const back = parseMemoriaMarkdown(
			[
				'# Billing',
				'',
				'How invoices are numbered and sent, across our apps.',
				'',
				'## Key facts',
				'',
				'- Invoices are numbered per year.',
				'  Gaps are not allowed.',
				'- VAT is computed per line.',
				'',
				'## Glossary',
				'',
				'- **Credit note**: cancels an invoice, never deletes it.',
				'- Proforma — a quote that looks like an invoice.',
				'',
				'## Code map',
				'',
				'- `billing/numbering.ts`: the sequence',
				'',
				'## Rules of thumb',
				'',
				'Never renumber.'
			].join('\n')
		);
		expect(back.inferredKind).toBe('datasheet');
		expect(back.content).toMatchObject({
			title: 'Billing',
			facts: ['Invoices are numbered per year. Gaps are not allowed.', 'VAT is computed per line.'],
			glossary: [
				{ term: 'Credit note', definition: 'cancels an invoice, never deletes it.' },
				{ term: 'Proforma', definition: 'a quote that looks like an invoice.' }
			],
			codeMap: [{ path: 'billing/numbering.ts', note: 'the sequence' }],
			sections: [{ title: 'Rules of thumb', body: 'Never renumber.' }]
		});
	});

	it('refuses a ## heading inside a section, which would split it', () => {
		const bad = parseContent('datasheet', {
			...datasheet,
			sections: [{ title: 'Flow', body: 'Intro\n\n## Oops' }]
		});
		expect(bad.ok).toBe(false);
	});

	it('round-trips every field of a skill, fences and pipes included', () => {
		const md = serializeMemoriaMarkdown('skill', skill, {
			slug: 'sveltekit-tauri',
			space: 'apps',
			revision: 4
		});
		const back = parseMemoriaMarkdown(md);
		expect(back.warnings).toEqual([]);
		expect(back).toMatchObject({
			kind: 'skill',
			slug: 'sveltekit-tauri',
			space: 'apps',
			revision: 4
		});
		expect(back.content).toEqual(skill);
		expect(md).toContain('## When to use it');
		expect(md).toContain('## Instructions');
		expect(md).toContain('````md');
	});

	it('round-trips a standard, multi-paragraph rules included', () => {
		const md = serializeMemoriaMarkdown('standard', standard, {
			slug: 'conventional-commits',
			space: 'general'
		});
		const back = parseMemoriaMarkdown(md);
		expect(back.warnings).toEqual([]);
		expect(back.content).toEqual({ ...standard });
		expect(md).toContain('## Rationale and exceptions');
		expect(md).not.toContain('## Scope');
	});

	it('reads a hand-written recipe without front matter', () => {
		const back = parseMemoriaMarkdown(
			[
				'# Grow a Proxmox VM disk',
				'',
				'Resize the disk on the host,',
				'then grow the filesystem in the guest.',
				'',
				'## Environment',
				'',
				'Proxmox VE | 8.2',
				'',
				'## Procedure',
				'',
				'1. Grow it.',
				'',
				'## Pitfalls',
				'',
				'### growpart says NOCHANGE',
				'**Cause:** the root partition is not the last one.',
				'**Fix:** move swap.',
				'',
				'## Troubleshooting',
				'',
				'Reboot.'
			].join('\n')
		);
		expect(back.kind).toBeNull();
		expect(back.inferredKind).toBe('recipe');
		expect(back.content).toMatchObject({
			title: 'Grow a Proxmox VM disk',
			summary: 'Resize the disk on the host, then grow the filesystem in the guest.',
			environment: [{ component: 'Proxmox VE', version: '8.2' }],
			steps: '1. Grow it.',
			pitfalls: [
				{
					symptom: 'growpart says NOCHANGE',
					cause: 'the root partition is not the last one.',
					fix: 'move swap.'
				}
			],
			notes: '### Troubleshooting\n\nReboot.'
		});
		expect(back.warnings).toEqual([
			'“Troubleshooting” is not a Memoria section: it was added to the notes.'
		]);
	});

	it('accepts YAML lists, quoted values and camelCase keys', () => {
		const back = parseMemoriaMarkdown(
			'---\nkind: Standard\ntitle: "Tabs: never"\ntags:\n  - git\n  - "all"\nverifiedOn: 2026-01-02\nrevision: r7\n---\n## Rules\n1. **MUST** indent with tabs.\nnot a rule\n'
		);
		expect(back).toMatchObject({ kind: 'standard', revision: 7 });
		expect(back.content).toMatchObject({
			title: 'Tabs: never',
			tags: ['git', 'all'],
			verifiedOn: '2026-01-02',
			rules: [{ level: 'must', text: 'indent with tabs.' }]
		});
		expect(back.warnings).toHaveLength(1);
	});

	it('reads YAML comments and keeps a “#” that is part of a value', () => {
		const back = parseMemoriaMarkdown(
			'---\nkind: recipe   # recipe, standard or skill\ntitle: "Fix issue #12 in C#"\nsummary: C# builds fail #sometimes\n---\n'
		);
		expect(back.kind).toBe('recipe');
		expect(back.content.title).toBe('Fix issue #12 in C#');
		expect(back.content.summary).toBe('C# builds fail');
		const md = serializeMemoriaMarkdown(
			'recipe',
			{ ...skill, title: 'Fix issue #12 in C#', summary: 'Ends with a colon:' },
			{ slug: 'x', space: 'general' }
		);
		expect(parseMemoriaMarkdown(md).content).toMatchObject({
			title: 'Fix issue #12 in C#',
			summary: 'Ends with a colon:'
		});
	});

	it('names the sections a kind would drop', () => {
		const back = parseMemoriaMarkdown('# T\n\nS\n\n## Rules\n\n- MUST: x\n\n## Steps\n\n1. y\n');
		expect(back.inferredKind).toBe('standard');
		expect(unusedSections('recipe', back.content)).toEqual(['Rules']);
		expect(unusedSections('standard', back.content)).toEqual(['Procedure']);
	});

	it('produces content the entry schema accepts', () => {
		const md = serializeMemoriaMarkdown('skill', skill, { slug: 's', space: 'general' });
		const parsed = parseContent('skill', parseMemoriaMarkdown(md).content);
		expect(parsed.ok).toBe(true);
	});
});
