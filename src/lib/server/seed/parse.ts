import { parseMemoriaMarkdown } from '../memoria-md.ts';

/** Example entries are Memoria Markdown files, like any import. */
export function parseSeed(src: string) {
	const parsed = parseMemoriaMarkdown(src);
	if (!parsed.slug || !parsed.kind) throw new Error('example entry without a slug or kind');
	if (parsed.warnings.length)
		throw new Error(`example ${parsed.slug}: ${parsed.warnings.join(' ')}`);
	return {
		slug: parsed.slug,
		kind: parsed.kind,
		space: parsed.space ?? 'general',
		content: parsed.content
	};
}
