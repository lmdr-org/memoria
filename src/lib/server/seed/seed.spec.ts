import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseSeed } from './parse.ts';
import { parseContent } from '../content.ts';
import { lint } from '../lint.ts';

const dir = new URL('.', import.meta.url).pathname;

describe('starter entries', () => {
	for (const file of readdirSync(dir).filter((f) => f.endsWith('.md'))) {
		it(`${file} is valid and passes the checks`, () => {
			const seed = parseSeed(readFileSync(join(dir, file), 'utf8'));
			const parsed = parseContent(seed.kind, { ...seed.content });
			if (!parsed.ok) throw new Error(JSON.stringify(parsed.issues));
			if (seed.kind === 'standard') expect(parsed.content.rules.length).toBeGreaterThan(2);
			else expect(parsed.content.pitfalls.every((p) => p.symptom && p.cause && p.fix)).toBe(true);
			if (seed.kind === 'skill') {
				expect(parsed.content.trigger).toMatch(/^Use when/);
				expect(parsed.content.files.length).toBeGreaterThan(0);
			}
			expect(lint(parsed.content).filter((f) => f.severity === 'block')).toEqual([]);
		});
	}
});
