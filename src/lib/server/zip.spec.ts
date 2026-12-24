import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { zip } from './zip.ts';

describe('zip', () => {
	it('writes an archive that unzip can read back', () => {
		const dir = mkdtempSync(join(tmpdir(), 'memoria-zip-'));
		const file = join(dir, 'skill.zip');
		writeFileSync(
			file,
			zip([
				{ path: 'my-skill/SKILL.md', content: '---\nname: my-skill\n---\n# Hé\n' },
				{ path: 'my-skill/templates/ci.yml', content: 'stages: [check]\n'.repeat(50) }
			])
		);
		const listing = execFileSync('python3', [
			'-c',
			'import sys,zipfile; z=zipfile.ZipFile(sys.argv[1]); print(z.testzip()); print("\\n".join(z.namelist())); print(z.read("my-skill/SKILL.md").decode())',
			file
		]).toString();
		expect(listing).toContain('None');
		expect(listing).toContain('my-skill/templates/ci.yml');
		expect(listing).toContain('# Hé');
		expect(readFileSync(file).length).toBeGreaterThan(100);
	});
});
