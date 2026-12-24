import { describe, expect, it } from 'vitest';
import {
	applyTranslation,
	emptyTranslation,
	type EntryContent,
	type Translation
} from '#lib/entry.ts';
import {
	hashContent,
	linkedSlugs,
	originalHash,
	parseContent,
	searchBody,
	settleTranslations
} from './content.ts';
import { parseMemoriaMarkdown, serializeTranslation, translationInput } from './memoria-md.ts';
import { parseEntryFiles } from './local/scan.ts';
import { diffContent } from './diff.ts';
import { lint } from './lint.ts';
import { frenchSpaces } from './markdown.ts';

const sheet = `---
kind: datasheet
about: feature
slug: agent-access
title: Agent access
summary: How agents read Memoria with as few tokens as possible, through MCP or plain HTTP.
tags: [mcp, llm]
---

## Key facts

- MCP over stateless HTTP at \`/mcp\`.
- Only reviewed revisions are served.

## Stack

| Component | Version |
| --- | --- |
| SvelteKit | 3 |

## Code map

| Path | What it holds |
| --- | --- |
| \`src/lib/server/mcp.ts\` | tool definitions |
| \`src/routes/api/\` | entries, search |

## Glossary

| Term | Meaning |
| --- | --- |
| Layer | What an agent gets first |

## Token budget

The default answer stops at the key facts. See [[local-mode]].
`;

const sheetFr = `---
kind: datasheet
lang: fr
slug: agent-access
title: Accès des agents
summary: Comment les agents lisent Memoria avec le moins de tokens possible, par MCP ou en HTTP.
---

## Faits clés

- MCP en HTTP sans état sur \`/mcp\`.
- Seules les révisions relues sont servies.

## Plan du code

| Chemin | Contenu |
| --- | --- |
| \`src/lib/server/mcp.ts\` | les définitions des outils |

## Glossaire

| Terme | Sens |
| --- | --- |
| Couche | Ce qu’un agent reçoit d’abord |

## Budget de tokens

La réponse par défaut s’arrête aux faits clés. Voir [[local-mode]].
`;

const article = `---
kind: article
slug: overview
title: Memoria, explained
summary: What Memoria is for, and how people and agents use it day to day.
tags: [memoria]
---

Memoria is a knowledge base for a team and its agents.

## Why it exists

Agents forget.
`;

const articleFr = `---
kind: article
lang: fr
slug: overview
title: Memoria, expliqué
summary: À quoi sert Memoria, et comment les gens et les agents s’en servent au quotidien.
---

Memoria est une base de connaissances pour une équipe et ses agents.

## Pourquoi il existe

Les agents oublient.
`;

const parsed = (src: string) => {
	const p = parseMemoriaMarkdown(src);
	const r = parseContent(p.kind!, p.content);
	if (!r.ok) throw new Error(JSON.stringify(r.issues));
	return r.content;
};

describe('translations', () => {
	it('reads a translated datasheet under its own headings, and writes it back the same', () => {
		const original = parsed(sheet);
		const p = parseMemoriaMarkdown(sheetFr, { kind: 'datasheet' });
		expect(p.lang).toBe('fr');
		expect(p.warnings).toEqual([]);
		const r = parseContent('datasheet', {
			...original,
			translations: { fr: translationInput(p) }
		});
		expect(r.ok).toBe(true);
		if (!r.ok) return;
		const t = r.content.translations.fr!;
		expect(t.title).toBe('Accès des agents');
		expect(t.facts).toEqual([
			'MCP en HTTP sans état sur `/mcp`.',
			'Seules les révisions relues sont servies.'
		]);
		// Only the paths it gives a note for; the others keep the English note.
		expect(t.codeMap).toEqual([
			{ path: 'src/lib/server/mcp.ts', note: 'les définitions des outils' }
		]);
		expect(t.glossary).toEqual([{ term: 'Couche', definition: 'Ce qu’un agent reçoit d’abord' }]);
		expect(t.sections.map((x) => x.title)).toEqual(['Budget de tokens']);
		expect(t.source).toBe('');

		const again = serializeTranslation('datasheet', t, { slug: 'agent-access', lang: 'fr' });
		expect(again).toBe(sheetFr);
	});

	it('reads a translated article whole, and shows it in place of the original', () => {
		const original = parsed(article);
		const p = parseMemoriaMarkdown(articleFr.replace('kind: article\n', ''), { kind: 'article' });
		const r = parseContent('article', { ...original, translations: { fr: translationInput(p) } });
		expect(r.ok).toBe(true);
		if (!r.ok) return;
		const shown = applyTranslation(r.content, r.content.translations.fr!);
		expect(shown.title).toBe('Memoria, expliqué');
		expect(shown.body).toContain('## Pourquoi il existe');
		// What is not words stays the original's.
		expect(shown.tags).toEqual(['memoria']);
		expect(
			serializeTranslation('article', r.content.translations.fr!, { slug: 'overview', lang: 'fr' })
		).toBe(articleFr);
	});

	it('checks a translation with its original’s limits, and refuses one for other kinds', () => {
		const original = parsed(article);
		const short = parseContent('article', {
			...original,
			translations: { fr: { title: 'Mem', summary: 'Trop court.', body: 'Texte.' } }
		});
		expect(short.ok).toBe(false);
		if (!short.ok) {
			expect(Object.keys(short.issues)).toEqual(['fr.title', 'fr.summary', 'fr.body']);
		}
		const recipe = parseContent('recipe', {
			title: 'Grow a Proxmox VM disk',
			summary: 'Resize the disk on the host, then grow the filesystem in the guest.',
			tags: ['proxmox'],
			environment: [{ component: 'Proxmox VE', version: '8.2' }],
			steps: '1. Grow it.',
			translations: { fr: { title: 'Agrandir un disque', summary: 'x'.repeat(30) } }
		});
		expect(recipe.ok).toBe(false);
	});

	it('keeps the hash of entries without translations, and changes it with one', () => {
		const original = parsed(article);
		const fr: Translation = {
			...emptyTranslation(),
			title: 'Memoria, expliqué',
			summary: 'À quoi sert Memoria, et comment on s’en sert.',
			source: originalHash('article', original)
		};
		const withFr: EntryContent = { ...original, translations: { fr } };
		expect(originalHash('article', original)).toBe(hashContent('article', original));
		expect(hashContent('article', withFr)).not.toBe(hashContent('article', original));
		expect(originalHash('article', withFr)).toBe(originalHash('article', original));
	});

	it('says what a translation was made from, and keeps it while its words do not change', () => {
		const v1 = parsed(article);
		const fr: Translation = {
			...emptyTranslation(),
			title: 'Memoria, expliqué',
			summary: 'À quoi sert Memoria, et comment on s’en sert.'
		};
		// Written now: it follows this original.
		const r1 = settleTranslations('article', { ...v1, translations: { fr } }, null);
		expect(r1.translations.fr!.source).toBe(originalHash('article', v1));

		// The English changes, the French does not: it stays behind.
		const v2 = { ...v1, body: v1.body + '\n\nMore.', translations: { fr } };
		const r2 = settleTranslations('article', v2, r1);
		expect(r2.translations.fr!.source).toBe(originalHash('article', v1));
		expect(r2.translations.fr!.source).not.toBe(originalHash('article', v2));

		// The French is rewritten: it follows the English again.
		const v3 = { ...v2, translations: { fr: { ...fr, title: 'Memoria, en bref' } } };
		const r3 = settleTranslations('article', v3, r2);
		expect(r3.translations.fr!.source).toBe(originalHash('article', v2));

		// Kinds that are not translated lose any translation.
		expect(settleTranslations('recipe', v3, null).translations).toEqual({});
	});

	it('pairs slug.fr.md with its original in a folder, and explains strays', () => {
		const { entries, problems } = parseEntryFiles([
			{ file: 'agent-access.md', src: sheet },
			{ file: 'agent-access.fr.md', src: sheetFr },
			{ file: 'overview.md', src: article },
			{ file: 'notes/overview.fr.md', src: articleFr.replace('slug: overview\n', '') },
			{ file: 'gone.fr.md', src: articleFr.replace('slug: overview', 'slug: gone') },
			{ file: 'again.md', src: sheetFr.replace('slug: agent-access', 'slug: overview') }
		]);
		expect(
			entries.map((e) => [e.slug, Object.keys(e.content.translations), e.translationFiles])
		).toEqual([
			['agent-access', ['fr'], { fr: 'agent-access.fr.md' }],
			['overview', ['fr'], { fr: 'notes/overview.fr.md' }]
		]);
		expect(problems.map((p) => [p.file, p.message.split(' ').slice(0, 3).join(' ')])).toEqual([
			['gone.fr.md', 'No entry “gone”'],
			['again.md', 'notes/overview.fr.md already translates']
		]);
		const e = entries[0];
		expect(e.hash).toBe(hashContent('datasheet', e.content));
	});

	it('searches, links, checks and diffs the translated words too', () => {
		const original = parsed(sheet);
		const p = parseMemoriaMarkdown(sheetFr, { kind: 'datasheet' });
		const r = parseContent('datasheet', { ...original, translations: { fr: translationInput(p) } });
		if (!r.ok) throw new Error('invalid');
		expect(searchBody(r.content)).toContain('Seules les révisions relues');
		expect(linkedSlugs(r.content)).toEqual(['local-mode']);
		const hidden = {
			...r.content,
			translations: { fr: { ...r.content.translations.fr!, summary: 'Lisez\u200b ceci.' } }
		};
		expect(lint(hidden).map((f) => f.field)).toContain('fr.summary');
		const diff = diffContent('datasheet', original, r.content);
		const fr = diff.find((d) => d.key === 'translations.fr')!;
		expect(fr.label).toBe('French translation');
		expect(fr.changed).toBe(true);
		expect(diff.filter((d) => d.changed).map((d) => d.key)).toEqual(['translations.fr']);
	});

	it('keeps French punctuation on its line, outside code only', () => {
		expect(frenchSpaces('<p>Voir ceci : <code>a ? b : c</code> ; « oui » !</p>')).toBe(
			'<p>Voir ceci\u202F: <code>a ? b : c</code>\u202F; «\u202Foui\u202F»\u202F!</p>'
		);
		expect(frenchSpaces('<pre><code>x : y</code></pre> fin ?')).toBe(
			'<pre><code>x : y</code></pre> fin\u202F?'
		);
	});
});
