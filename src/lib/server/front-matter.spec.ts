import { describe, expect, it } from 'vitest';
import { yamlIssues } from './front-matter.ts';
import { parseMemoriaMarkdown } from './memoria-md.ts';
import { parseEntryFiles } from './local/scan.ts';
import { filingSkill } from './agent-skill.ts';

const issues = (...lines: string[]) => yamlIssues(['---', ...lines, '---', '', 'Text.'].join('\n'));

describe('front matter that YAML refuses', () => {
	it.each([
		['summary: A guarded upload: a QR token traded for a cookie', 'colon followed by a space'],
		['title: Before you start:', 'ends with a colon'],
		['title: "Insets" on Android', 'opens a quote'],
		["title: 'It's here", 'opens a quote'],
		['title: `pnpm install` fails', 'YAML reserves'],
		['title: @agent does it', 'YAML reserves'],
		['title: *.md files are ignored', 'YAML reserves'],
		['title: % of seats sold', 'YAML reserves'],
		['title: - not a list', 'YAML reserves'],
		['tags: [a, b', 'does not end there'],
		['title: [WIP] A title', 'does not end there'],
		['tags:\n  - one\n  - two: three', 'colon followed by a space'],
		['title: One\ntitle: Two', 'given twice'],
		['title: One\nand a stray line', 'not a “key: value” line']
	])('%s', (line, why) => {
		expect(issues(line).join()).toContain(why);
	});

	it.each([
		'summary: See https://example.com/a:b for 10:30, C::D and 1:1',
		'summary: "A guarded upload: a QR token"  # quoted',
		"summary: 'It''s fine: really'",
		'summary: It is 100% fine, isn’t it? - yes - [see] {this} & that *too*',
		'tags: [a, "b: c"]',
		'tags:\n- one\n- two',
		'summary: >\n  Folded: it may hold anything\n  - even this\ntitle: Next',
		'summary:',
		'# a comment: with a colon',
		'title: Kept # comment: dropped'
	])('accepts %s', (line) => {
		expect(issues(line)).toEqual([]);
	});

	it('has nothing to say about a file without front matter', () => {
		expect(yamlIssues('# Title: yes\n\nText: more.')).toEqual([]);
	});

	it('warns about a file, and loads it all the same', () => {
		const src = `---\nkind: article\nspace: general\ntitle: Uploads: how they work\nsummary: How a guest sends a photo to the album.\ntags: [uploads]\n---\n\n${'Text of the article. '.repeat(5)}\n`;
		const { entries, problems, warnings } = parseEntryFiles([{ file: 'uploads.md', src }]);
		expect(problems).toEqual([]);
		expect(entries[0].content.title).toBe('Uploads: how they work');
		expect(warnings).toEqual([
			{
				file: 'uploads.md',
				message: 'Its front matter is not valid YAML.',
				details: ['title: put the value in double quotes, it holds a colon followed by a space.']
			}
		]);
	});

	it('reads a list written without indentation, as YAML does', () => {
		expect(parseMemoriaMarkdown('---\ntags:\n- one\n- two\n---\n').content.tags).toEqual([
			'one',
			'two'
		]);
	});

	it('writes none itself: the skill it gives agents, whatever the instance is called', () => {
		for (const local of [null, { dir: '.memoria' }]) {
			const o = {
				server: 'memoria-acme',
				name: 'Acme: "the" wiki',
				origin: 'https://m.example',
				local
			};
			expect(yamlIssues(filingSkill(o))).toEqual([]);
		}
	});
});
