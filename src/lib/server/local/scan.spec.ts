import { afterAll, describe, expect, it } from 'vitest';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { listFiles, readEntries } from './scan.ts';

const dir = mkdtempSync(join(tmpdir(), 'memoria-scan-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const recipe = (front: string) => `---
${front}
title: Grow a Proxmox VM disk
summary: Resize the disk on the host, then grow the filesystem in the guest.
tags: [proxmox]
---

## Operating conditions

| Component | Version |
| --- | --- |
| Proxmox VE | 8.2 |

## Procedure

1. Grow it.
`;

const put = (file: string, text: string) => {
	mkdirSync(join(dir, file, '..'), { recursive: true });
	writeFileSync(join(dir, file), text);
};

put('proxmox-vm-grow-disk.md', recipe('kind: recipe'));
put('infra/named.md', recipe('kind: recipe\nslug: lvm-extend\nspace: infra'));
put('dupe.md', recipe('slug: lvm-extend'));
put('Bad Name.md', recipe('kind: recipe'));
put('empty.md', '---\nkind: recipe\ntitle: Too short\n---\n');
put('leak.md', recipe('kind: recipe').replace('1. Grow it.', `1. Use ghp_${'A'.repeat(36)}`));
put('README.md', '# What this folder is\n');
put('.drafts/hidden.md', recipe('kind: recipe'));
put('notes.txt', 'not an entry');

describe('local folder', () => {
	it('lists entry files only, recursively, with forward slashes', () => {
		expect(listFiles(dir).map((f) => f.file)).toEqual([
			'Bad Name.md',
			'dupe.md',
			'empty.md',
			'infra/named.md',
			'leak.md',
			'proxmox-vm-grow-disk.md'
		]);
	});

	it('loads valid files and explains every other one', () => {
		const files = listFiles(dir).map((f) => f.file);
		const { entries, problems } = readEntries(dir, files);
		// Files are read in path order, so the first one to claim a slug keeps it.
		expect(entries.map((e) => [e.file, e.slug, e.space])).toEqual([
			['dupe.md', 'lvm-extend', 'general'],
			['proxmox-vm-grow-disk.md', 'proxmox-vm-grow-disk', 'general']
		]);
		const why = Object.fromEntries(problems.map((p) => [p.file, p.message]));
		expect(why['Bad Name.md']).toMatch(/is not a slug/);
		expect(why['empty.md']).toMatch(/fields need attention/);
		expect(why['leak.md']).toMatch(/automated checks refused/);
		expect(why['infra/named.md']).toMatch(/dupe\.md already uses the slug/);
	});

	it('reads nothing from a folder that does not exist yet', () => {
		expect(listFiles(join(dir, 'missing'))).toEqual([]);
	});
});
