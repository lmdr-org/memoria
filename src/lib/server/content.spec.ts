import { describe, expect, it } from 'vitest';
import {
	articleParts,
	hashContent,
	linkedSlugs,
	parseContent,
	slugify,
	standardDigest,
	toMarkdown,
	toSkillMd
} from './content.ts';

const recipe = {
	title: '  Grow a Proxmox VM disk   without reinstalling ',
	summary: 'Resize the disk on the host, then grow the partition and filesystem in the guest.',
	environment: [{ component: 'Proxmox VE', version: '8.2', note: '' }],
	steps: '1. Grow it, see [[lvm-basics]].\r\n2. Check it.',
	verify: '',
	pitfalls: [
		{
			symptom: 'growpart says NOCHANGE.',
			cause: 'The root partition is not the last one.',
			fix: 'Move swap.'
		}
	],
	notes: '',
	tags: ['Proxmox', 'proxmox', 'lvm'],
	verifiedOn: ''
};

const prov = {
	slug: 'proxmox-vm-grow-disk',
	kind: 'recipe' as const,
	space: 'infra',
	number: 3,
	hash: 'a'.repeat(64),
	reviewers: ['ana', 'bo']
};

describe('content', () => {
	it('normalises whitespace, tags and empty values', () => {
		const r = parseContent('recipe', { ...recipe, verifiedOn: null });
		expect(r.ok).toBe(true);
		if (!r.ok) return;
		expect(r.content.title).toBe('Grow a Proxmox VM disk without reinstalling');
		expect(r.content.steps).toBe('1. Grow it, see [[lvm-basics]].\n2. Check it.');
		expect(r.content.tags).toEqual(['proxmox', 'lvm']);
		expect(r.content.environment[0]).toEqual({ component: 'Proxmox VE', version: '8.2' });
	});

	it('reports issues by field', () => {
		const r = parseContent('recipe', {
			...recipe,
			title: 'abc',
			environment: [],
			verifiedOn: '24/10/2026'
		});
		expect(r.ok).toBe(false);
		if (r.ok) return;
		expect(Object.keys(r.issues)).toEqual(
			expect.arrayContaining(['title', 'environment', 'verifiedOn'])
		);
	});

	it('requires rules for a standard and a trigger for a skill', () => {
		const std = parseContent('standard', {
			title: 'Commit messages',
			summary: 'Every commit subject follows Conventional Commits.',
			tags: ['all'],
			environment: [],
			rules: []
		});
		expect(std.ok).toBe(false);
		const skill = parseContent('skill', {
			title: 'Deploy',
			summary: 'Deploys the app to staging the way we always do.',
			tags: ['ci'],
			steps: '1. Run the deploy job.',
			trigger: ''
		});
		expect(skill.ok).toBe(false);
		if (!skill.ok) expect(skill.issues.trigger).toBeTruthy();
	});

	it('refuses unsafe skill file paths', () => {
		const base = {
			title: 'Deploy',
			summary: 'Deploys the app to staging the way we always do.',
			tags: ['ci'],
			steps: '1. Run the deploy job.',
			trigger: 'Use when deploying the app to staging.'
		};
		for (const path of ['../etc/passwd', '.git/config', '/abs.txt', 'SKILL.md']) {
			const r = parseContent('skill', { ...base, files: [{ path, content: 'x' }] });
			expect(r.ok, path).toBe(false);
		}
		expect(
			parseContent('skill', { ...base, files: [{ path: 'templates/ci.yml', content: 'x' }] }).ok
		).toBe(true);
	});

	it('hashes identical content identically, and the kind is part of it', () => {
		const a = parseContent('recipe', { ...recipe, verifiedOn: null });
		const b = parseContent('recipe', {
			...recipe,
			verifiedOn: null,
			title: 'Grow a Proxmox VM disk without reinstalling'
		});
		if (!a.ok || !b.ok) throw new Error('invalid');
		expect(hashContent('recipe', a.content)).toBe(hashContent('recipe', b.content));
		expect(hashContent('skill', a.content)).not.toBe(hashContent('recipe', a.content));
	});

	it('writes compact Markdown with provenance on one line', () => {
		const r = parseContent('recipe', {
			...recipe,
			verifiedOn: '2026-10-20',
			notes: 'Long explanation.'
		});
		if (!r.ok) throw new Error('invalid');
		const md = toMarkdown('recipe', r.content, prov);
		expect(md.split('\n')[1]).toBe(
			'memoria:proxmox-vm-grow-disk r3 · recipe in infra · reviewed by ana, bo · verified 2026-10-20 · sha256:aaaaaaaaaaaa'
		);
		expect(md).toContain('Applies to: Proxmox VE 8.2');
		expect(md).toContain(
			'- growpart says NOCHANGE: The root partition is not the last one. Fix: Move swap.'
		);
		expect(md).toMatch(/Notes: \d+ more tokens with \?full=1/);
		expect(toMarkdown('recipe', r.content, prov, { full: true })).toContain(
			'## Notes\nLong explanation.'
		);
	});

	it('splits an article into its lead and parts, outside code fences', () => {
		const { lead, parts } = articleParts(
			'The lead.\n\n## Notes\n\nOne.\n\n```md\n## not a part\n```\n\n## Notes\n\nTwo.\n\n### Inside\n\nStill two.'
		);
		expect(lead).toBe('The lead.');
		expect(parts.map((x) => x.id)).toEqual(['notes', 'notes-2']);
		expect(parts[0].body).toContain('## not a part');
		expect(parts[1].body).toBe('Two.\n\n### Inside\n\nStill two.');
	});

	it('serves a long article in layers, and a short one whole', () => {
		const long = (s: string) => Array(60).fill(s).join(' ');
		const body = `A short lead.\n\n## Why it exists\n\n${long('Agents forget what the team decided.')}\n\n## Using it\n\n${long('Run the command and read the answer.')}`;
		const r = parseContent('article', {
			title: 'Memoria, explained',
			summary: 'What Memoria is for, how it fits together and how to use it day to day.',
			tags: ['memoria'],
			project: 'memoria',
			body
		});
		if (!r.ok) throw new Error('invalid');
		const p = { ...prov, slug: 'memoria-overview', kind: 'article' as const };
		const md = toMarkdown('article', r.content, p);
		expect(md).toContain('Article about memoria.');
		expect(md).toContain('A short lead.');
		expect(md).toMatch(/- why-it-exists: Why it exists, \d+ tokens/);
		expect(md).not.toContain('Agents forget');
		const part = toMarkdown('article', r.content, p, { sections: ['using-it'] });
		expect(part).toContain('## Using it');
		expect(part).not.toContain('Why it exists');
		expect(toMarkdown('article', r.content, p, { full: true })).toContain('Agents forget');
		const short = parseContent('article', { ...r.content, body: 'Short.\n\n## One\n\nText.' });
		if (!short.ok) throw new Error('invalid');
		expect(toMarkdown('article', short.content, p)).toContain('## One\n\nText.');
	});

	it('writes standards as numbered rules, and a digest without examples', () => {
		const r = parseContent('standard', {
			title: 'Commit messages follow Conventional Commits',
			summary: 'Every commit subject says what kind of change it is.',
			tags: ['all'],
			environment: [],
			rules: [
				{ level: 'must', text: 'Write the subject as `type(scope): summary`.' },
				{ level: 'should', text: 'Explain why in the body.' }
			],
			examples: '```text\nfix(auth): refresh the session\n```'
		});
		if (!r.ok) throw new Error(JSON.stringify(r.issues));
		const p = {
			...prov,
			slug: 'conventional-commits',
			kind: 'standard' as const,
			space: 'general'
		};
		const md = toMarkdown('standard', r.content, p);
		expect(md).toContain(
			'## Rules\nR1 MUST: Write the subject as `type(scope): summary`.\nR2 SHOULD: Explain why in the body.'
		);
		const digest = standardDigest(r.content, p);
		expect(digest).toContain('R2 SHOULD');
		expect(digest).not.toContain('fix(auth)');
		expect(digest).toContain('Examples: GET /e/conventional-commits.md');
	});

	it('writes a SKILL.md with a name and a description agents can match', () => {
		const r = parseContent('skill', {
			title: 'Deploy to staging',
			summary: 'Deploys the app to staging the way we always do.',
			tags: ['ci'],
			steps: '1. Run the deploy job.',
			trigger: 'Use when someone asks to deploy "the app" to staging.',
			files: [{ path: 'templates/deploy.yml', content: 'stages: [deploy]\n' }]
		});
		if (!r.ok) throw new Error(JSON.stringify(r.issues));
		const md = toSkillMd(r.content, { ...prov, slug: 'deploy-staging', kind: 'skill' });
		expect(
			md.startsWith(
				'---\nname: deploy-staging\ndescription: "Use when someone asks to deploy \\"the app\\" to staging."\n---\n'
			)
		).toBe(true);
		expect(md).toContain('- `templates/deploy.yml`');
	});

	it('finds [[links]] and derives slugs from titles', () => {
		const r = parseContent('recipe', { ...recipe, verifiedOn: null });
		if (!r.ok) throw new Error('invalid');
		expect(linkedSlugs(r.content)).toEqual(['lvm-basics']);
		expect(slugify('Expose one local service through WireGuard, and nothing else')).toBe(
			'expose-one-local-service-through-wireguard-nothing'
		);
	});
});
