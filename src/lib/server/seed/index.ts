import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { entry, user, type User } from '../db/schema.ts';
import { parseContent } from '../content.ts';
import { propose } from '../entries.ts';
import { parseSeed } from './parse.ts';

// Starter entries, in Memoria Markdown: rules and procedures most teams can keep
// as they are. They load only when an admin asks for them at setup, filed by the
// "example" system account, and wait for approval like anything else. The
// demonstration serves them too, approved, among its own.

const files = import.meta.glob('./*.md', {
	query: '?raw',
	import: 'default',
	eager: true
}) as Record<string, string>;

function exampleAuthor(): User {
	const found = db.select().from(user).where(eq(user.handle, 'example')).get();
	if (found) return found;
	return db
		.insert(user)
		.values({
			provider: 'system',
			providerUserId: 'example',
			handle: 'example',
			providerHandle: 'example',
			name: 'Starter entry'
		})
		.returning()
		.get();
}

/** The starter entries, parsed and checked; the tests keep them all valid. */
export function starterEntries() {
	return Object.entries(files)
		.sort()
		.flatMap(([file, src]) => {
			const seed = parseSeed(src);
			const parsed = parseContent(seed.kind, { ...seed.content });
			if (parsed.ok) return [{ ...seed, content: parsed.content }];
			console.error(`[starter] ${file} is invalid:`, parsed.issues);
			return [];
		});
}

export function loadStarters() {
	const author = exampleAuthor();
	let created = 0;
	for (const { slug, kind, content } of starterEntries()) {
		if (db.select({ id: entry.id }).from(entry).where(eq(entry.slug, slug)).get()) continue;
		propose(author, {
			slug,
			kind,
			content,
			message: 'Starter entry that comes with Memoria. Approve it as it is, or make it yours first.'
		});
		created++;
	}
	return created;
}
