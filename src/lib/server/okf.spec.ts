import { readFileSync, readdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { emptyContent, type EntryContent } from '#lib/entry.ts';
import { originalHash } from './content.ts';
import { isEntryFile, parseEntryFiles, type FileEntry } from './local/scan.ts';
import { okfBundle, outsideCode, type OkfEntry } from './okf.ts';

const bundle = { title: 'Test', description: 'What the test knows.', spaces: new Map() };
const text = (f: { content: string | Uint8Array }) => f.content as string;

const entry = (slug: string, body: string, more: Partial<OkfEntry> = {}): OkfEntry => ({
	slug,
	kind: 'article',
	space: 'general',
	content: { ...emptyContent(), title: `About ${slug}`, summary: 'S.', tags: ['a'], body },
	verified: [],
	...more
});

const exported = (entries: OkfEntry[]) =>
	new Map(okfBundle(entries, bundle).map((f) => [f.path, text(f)]));

/** This repository's own entries and the examples: one of each kind but a plan. */
function realEntries(): FileEntry[] {
	return ['.memoria', 'src/lib/server/seed'].flatMap((dir) => {
		const files = readdirSync(dir)
			.filter(isEntryFile)
			.map((file) => ({ file, src: readFileSync(join(dir, file), 'utf8') }));
		const { entries, problems } = parseEntryFiles(files);
		expect(problems).toEqual([]);
		return entries;
	});
}

describe('OKF export', () => {
	it('gives every entry the type that makes it an OKF concept, and what Memoria adds as x- keys', () => {
		const out = exported([
			entry('why-sqlite', 'One file.', {
				revision: 3,
				verified: [
					{ by: 'human:jane', at: new Date('2026-12-01T09:00:00Z') },
					{ by: 'process:git-infra', at: new Date('2026-12-02T09:00:00Z') }
				],
				content: {
					...emptyContent(),
					title: 'Why: "SQLite"',
					summary: 'Because: one file.',
					tags: ['sqlite', '1.0'],
					project: 'memoria',
					body: 'One file.'
				}
			})
		]);
		expect(out.get('general/why-sqlite.md')).toBe(`---
type: Article
title: "Why: \\"SQLite\\""
description: "Because: one file."
tags: ["sqlite", "1.0"]
verified:
  - { by: "human:jane", at: "2026-12-01T09:00:00.000Z" }
  - { by: "process:git-infra", at: "2026-12-02T09:00:00.000Z" }
x-memoria-revision: 3
x-memoria-project: memoria
---

One file.
`);
	});

	it('does not say who wrote an entry, nor that it was verified when nobody did', () => {
		const md = exported([entry('note', 'Text.')]).get('general/note.md')!;
		expect(md).not.toMatch(/^(generated|verified|x-memoria-revision):/m);
	});

	it('turns [[links]] into relative Markdown links, across spaces', () => {
		const out = exported([
			entry('one', 'See [[two]], [[two|the other]] and [[three]].'),
			entry('two', 'Back to [[one]].', { space: 'infra' })
		]);
		expect(out.get('general/one.md')).toContain(
			'See [About two](../infra/two.md), [the other](../infra/two.md) and [[three]].'
		);
		expect(out.get('infra/two.md')).toContain('Back to [About one](../general/one.md).');
	});

	it('leaves code alone, and keeps a link in a table cell in its cell', () => {
		const code = 'Write `[[one]]`.\n\n```sh\n[[one]]\n```\n\n| A |\n| --- |\n| [[one\\|x]] |';
		const md = exported([entry('one', code)]).get('general/one.md')!;
		expect(md).toContain('Write `[[one]]`.');
		expect(md).toContain('```sh\n[[one]]\n```');
		expect(md).toContain('| [x](one.md) |');
		expect(outsideCode('a ``b ` c`` d\n~~~\ne\n~~~\nf', (s) => s.toUpperCase())).toBe(
			'A ``b ` c`` D\n~~~\ne\n~~~\nF'
		);
	});

	it('escapes a title that would break the link it becomes', () => {
		const target = entry('two', 'x');
		target.content = { ...target.content, title: 'Arrays [a] | pipes' };
		const md = exported([entry('one', '[[two]]'), target]).get('general/one.md')!;
		expect(md).toContain('[Arrays \\[a\\] \\| pipes](two.md)');
	});

	it('writes an index per folder, and never an entry over a reserved name', () => {
		const out = exported([entry('index', 'x'), entry('log', 'See [[index]].')]);
		expect([...out.keys()].sort()).toEqual([
			'general/_index.md',
			'general/_log.md',
			'general/index.md',
			'index.md'
		]);
		expect(out.get('general/_log.md')).toContain('[About index](_index.md)');
		expect(out.get('index.md')).toMatch(/^---\nokf_version: "0\.3"\ntitle: "Test"\n/);
		expect(out.get('index.md')).toContain('* [general](general/)');
		expect(out.get('general/index.md')).toBe(
			'# Articles\n\n* [About index](_index.md) - S.\n* [About log](_log.md) - S.\n'
		);
	});

	it('loses nothing: every real entry reads back the same', () => {
		const originals = realEntries();
		const plan: Partial<EntryContent> = {
			title: 'Ship the export',
			summary: 'What is left before the export ships.',
			tags: ['okf'],
			target: '0.7.0',
			stage: 'planned',
			body: 'Why it matters: see [[memoria]].',
			tasks: [
				{
					id: 2,
					text: 'Run the validator',
					done: true,
					doneOn: '2026-12-22',
					who: 'agent',
					project: 'memoria',
					details: '```sh\nvalidate.py okf\n```'
				}
			]
		};
		originals.push({
			...originals[0],
			slug: 'ship-the-export',
			kind: 'plan',
			content: { ...emptyContent(), ...plan }
		});
		const files = okfBundle(
			originals.map((e) => ({ ...e, verified: [] })),
			bundle
		).filter((f) => basename(f.path) !== 'index.md');

		const titles = new Map(originals.map((e) => [e.slug, e.content.title]));
		const back = files.map((f) => {
			const body = outsideCode(text(f), (s) =>
				s.replace(/\[([^\]\n]+)\]\((?:\.\.\/[a-z0-9-]+\/)?([a-z0-9-]+)\.md\)/g, (_, label, slug) =>
					label === titles.get(slug) ? `[[${slug}]]` : `[[${slug}|${label}]]`
				)
			);
			return {
				file: basename(f.path),
				src: body
					.replace(/^type: (.+)$/m, (_, t: string) => `kind: ${t.toLowerCase()}`)
					.replace(/^description:/m, 'summary:')
					.replace(/^x-memoria-([a-z-]+):/gm, (_, k: string) => `${k.replace(/-/g, '_')}:`)
			};
		});
		const { entries, problems } = parseEntryFiles(back);
		expect(problems).toEqual([]);
		expect(new Map(entries.map((e) => [e.slug, originalHash(e.kind, e.content)]))).toEqual(
			new Map(originals.map((e) => [e.slug, originalHash(e.kind, e.content)]))
		);
		for (const e of originals)
			expect(entries.find((x) => x.slug === e.slug)!.content.translations).toEqual(
				e.content.translations
			);
	});
});
