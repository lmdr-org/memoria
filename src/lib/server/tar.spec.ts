import { afterAll, describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readTar } from './tar.ts';

const dir = mkdtempSync(join(tmpdir(), 'memoria-tar-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const long = `${'deep/'.repeat(25)}entry.md`;
mkdirSync(join(dir, 'src', 'features'), { recursive: true });
mkdirSync(join(dir, 'src', long, '..'), { recursive: true });
writeFileSync(join(dir, 'src', 'memoria.md'), '# Memoria\n');
writeFileSync(join(dir, 'src', 'features', 'auth é.md'), 'accents\n');
writeFileSync(join(dir, 'src', long), 'long\n');

describe('tar', () => {
	it('reads the files a CI job sends, long and accented names included', () => {
		const archive = execFileSync('tar', ['-c', '-C', join(dir, 'src'), '.']);
		const files = Object.fromEntries(readTar(archive).map((f) => [f.path, f.data.toString()]));
		expect(files['memoria.md']).toBe('# Memoria\n');
		expect(files['features/auth é.md']).toBe('accents\n');
		expect(files[long]).toBe('long\n');
	});

	it('reads gzipped archives', () => {
		const archive = execFileSync('tar', ['-cz', '-C', join(dir, 'src'), 'memoria.md']);
		expect(readTar(archive).map((f) => f.path)).toEqual(['memoria.md']);
	});
});
