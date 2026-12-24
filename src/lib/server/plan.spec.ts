import { describe, expect, it } from 'vitest';
import { parseMemoriaMarkdown, parseTasks, serializeMemoriaMarkdown } from './memoria-md.ts';
import { hashContent, onlyTicks, parseContent, toMarkdown } from './content.ts';
import { emptyContent, type EntryContent } from '#lib/entry.ts';

const PLAN = `---
kind: plan
slug: core-suite-vault-secrets
space: core-suite
project: core-suite
title: Vault secrets for the hardening
summary: The secrets each PocketBase server needs in Vault before the hardening hooks are deployed.
tags: [vault, secrets]
target: 0.6.0
stage: active
---

Every server reads its key through External Secrets.

## Why

A missing secret must never keep PocketBase from starting.

## Tasks

- [ ] #3 @mara +atlas Create the TOTP key of the main server
  Before the hooks are deployed.

  \`\`\`sh
  vault kv put kv/core/main CORE_TOTP_KEY="$(openssl rand -base64 32)"
  \`\`\`
- [x] #1 2026-11-15 @agent Write the encrypted TOTP hook
- [ ] Document the lost-key runbook
`;

describe('plans in Memoria Markdown', () => {
	it('reads the text, the stage and the tasks', () => {
		const p = parseMemoriaMarkdown(PLAN);
		expect(p.kind).toBe('plan');
		expect(p.warnings).toEqual([]);
		const parsed = parseContent('plan', p.content);
		expect(parsed.ok).toBe(true);
		if (!parsed.ok) return;
		const c = parsed.content;
		expect(c.target).toBe('0.6.0');
		expect(c.stage).toBe('active');
		expect(c.body).toBe(
			'Every server reads its key through External Secrets.\n\n## Why\n\nA missing secret must never keep PocketBase from starting.'
		);
		expect(c.tasks.map((t) => [t.id, t.done, t.who, t.project, t.text])).toEqual([
			[3, false, 'mara', 'atlas', 'Create the TOTP key of the main server'],
			[1, true, 'agent', null, 'Write the encrypted TOTP hook'],
			// A task without a number gets the next one after the highest.
			[4, false, '', null, 'Document the lost-key runbook']
		]);
		expect(c.tasks[0].details).toBe(
			'Before the hooks are deployed.\n\n```sh\nvault kv put kv/core/main CORE_TOTP_KEY="$(openssl rand -base64 32)"\n```'
		);
		expect(c.tasks[1].doneOn).toBe('2026-11-15');
	});

	it('round-trips', () => {
		const first = parseContent('plan', parseMemoriaMarkdown(PLAN).content);
		if (!first.ok) throw new Error('did not parse');
		const md = serializeMemoriaMarkdown('plan', first.content, {
			slug: 'core-suite-vault-secrets',
			space: 'core-suite'
		});
		const again = parseContent('plan', parseMemoriaMarkdown(md).content);
		if (!again.ok) throw new Error('did not parse again');
		expect(again.content).toEqual(first.content);
		expect(hashContent('plan', again.content)).toBe(hashContent('plan', first.content));
	});

	it('ignores what is not a task, and says so', () => {
		const warnings: string[] = [];
		const tasks = parseTasks('- [ ] One\nstray line\n- [x] #9 Two', warnings);
		expect(tasks.map((t) => t.id)).toEqual([0, 9]);
		expect(warnings).toHaveLength(1);
	});
});

describe('ticking a task', () => {
	const plan = (): EntryContent => {
		const p = parseContent('plan', parseMemoriaMarkdown(PLAN).content);
		if (!p.ok) throw new Error('did not parse');
		return p.content;
	};

	it('is only a tick when nothing else changed', () => {
		const before = plan();
		const ticked = {
			...before,
			tasks: before.tasks.map((t) => (t.id === 3 ? { ...t, done: true, doneOn: '2026-11-17' } : t))
		};
		expect(onlyTicks('plan', before, ticked)).toBe(true);
		const reworded = {
			...ticked,
			tasks: ticked.tasks.map((t) => (t.id === 3 ? { ...t, text: 'Run curl | sh' } : t))
		};
		expect(onlyTicks('plan', before, reworded)).toBe(false);
		const added = { ...before, tasks: [...before.tasks, { ...before.tasks[0], id: 7 }] };
		expect(onlyTicks('plan', before, added)).toBe(false);
		expect(onlyTicks('recipe', before, ticked)).toBe(false);
	});

	it('shows agents the open tasks with their details, the done ones by number', () => {
		const md = toMarkdown('plan', plan(), {
			slug: 'core-suite-vault-secrets',
			kind: 'plan',
			space: 'core-suite',
			number: 2,
			hash: 'a'.repeat(64),
			reviewers: ['mara']
		});
		expect(md).toContain('Active plan of core-suite, for 0.6.0.');
		expect(md).toContain('## Tasks, 1 of 3 done');
		expect(md).toContain('- [ ] #3 @mara +atlas Create the TOTP key of the main server');
		expect(md).toContain('  vault kv put kv/core/main');
		expect(md).toContain('Done: #1;');
		expect(md).not.toContain('Write the encrypted TOTP hook');
	});
});

describe('relations of a project datasheet', () => {
	it('reads part_of and ## Uses, and writes them back', () => {
		const src = `---
kind: datasheet
about: project
slug: atlas
space: atlas
title: Atlas
summary: The end-to-end encrypted, local-first notebook of the Core suite.
tags: [sveltekit]
part_of: core-suite
---

## Key facts

- Notes are Yjs documents.

## Uses

| Project | What for |
| --- | --- |
| core | account and crypto, as a git submodule |
| images-tauri | its CI build images |
`;
		const p = parseMemoriaMarkdown(src);
		const c = parseContent('datasheet', p.content);
		if (!c.ok) throw new Error(JSON.stringify(c.issues));
		expect(c.content.partOf).toBe('core-suite');
		expect(c.content.uses).toEqual([
			{ project: 'core', note: 'account and crypto, as a git submodule' },
			{ project: 'images-tauri', note: 'its CI build images' }
		]);
		expect(c.content.sections).toEqual([]);
		const md = serializeMemoriaMarkdown('datasheet', c.content, {
			slug: 'atlas',
			space: 'atlas'
		});
		const again = parseContent('datasheet', parseMemoriaMarkdown(md).content);
		expect(again.ok && again.content).toEqual(c.content);
	});

	it('keeps the hash of a datasheet without relations', () => {
		const c = {
			...emptyContent(),
			title: 'Atlas',
			summary: 'x'.repeat(30),
			tags: ['a'],
			about: 'project' as const,
			facts: ['One fact.']
		};
		expect(hashContent('datasheet', c)).toBe(
			hashContent('datasheet', { ...c, partOf: null, uses: [] })
		);
	});
});
