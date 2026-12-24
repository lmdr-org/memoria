import type { TranslationLang } from '#lib/entry.ts';

/** Which file each entry, and each of its translations, was read from, in local mode. */
const fileBySlug = new Map<string, string>();

export function setFiles(
	map: Iterable<[string, string, Partial<Record<TranslationLang, string>>?]>
) {
	fileBySlug.clear();
	for (const [slug, file, translations] of map) {
		fileBySlug.set(slug, file);
		for (const [lang, t] of Object.entries(translations ?? {}))
			fileBySlug.set(`${slug}.${lang}`, t);
	}
}

/** The file of an entry, or of its translation into `lang`. */
export function fileOf(slug: string, lang?: TranslationLang) {
	return fileBySlug.get(lang ? `${slug}.${lang}` : slug) ?? null;
}
