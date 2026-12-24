import { beforeAll, describe, expect, it } from 'vitest';
import { db, runMigrations } from './db/index.ts';
import { user, type User } from './db/schema.ts';
import {
	ensureDefaultSpace,
	firstSteps,
	getMachineEntry,
	propose,
	reviewQueue,
	reviewRevision
} from './entries.ts';
import { parseContent } from './content.ts';
import { loadStarters, starterEntries } from './seed/index.ts';

const person = (handle: string, role: User['role']): User =>
	db
		.insert(user)
		.values({ provider: 'local', providerUserId: handle, handle, providerHandle: handle, role })
		.returning()
		.get();

const standard = (title: string) => {
	const c = parseContent('standard', {
		title,
		summary: 'One rule that every project of the house follows.',
		tags: ['all'],
		rules: [{ level: 'must', text: 'Do the thing.' }]
	});
	if (!c.ok) throw new Error(JSON.stringify(c.issues));
	return c.content;
};

const file = (author: User, slug: string) =>
	propose(author, { slug, kind: 'standard', content: standard(slug), message: 'First' }).revision;

describe('approving one’s own work', () => {
	let jane: User;
	beforeAll(() => {
		runMigrations();
		ensureDefaultSpace();
		jane = person('jane', 'admin');
	});

	it('lets the only account approve, so a first standard reaches agents', () => {
		const r = file(jane, 'alone');
		expect(firstSteps(jane)).toMatchObject({ standards: 0, waiting: 1, company: false });
		expect(getMachineEntry('alone')).toBeNull();
		expect(reviewRevision(jane, r.id, 'approve', '').outcome).toBe('published');
		expect(getMachineEntry('alone')?.reviewers).toEqual(['jane (author)']);
		expect(firstSteps(jane)).toMatchObject({ standards: 1, waiting: 0, done: false });
	});

	it('still counts as alone beside members who cannot approve a standard', () => {
		person('bo', 'member');
		person('cy', 'reviewer');
		const r = file(jane, 'with-members');
		expect(reviewQueue(jane).find((q) => q.id === r.id)?.viewerCanApprove).toBe(true);
	});

	it('stops as soon as someone else can approve', () => {
		const ana = person('ana', 'admin');
		const r = file(jane, 'with-a-colleague');
		expect(reviewQueue(jane).find((q) => q.id === r.id)?.viewerCanApprove).toBe(false);
		expect(() => reviewRevision(jane, r.id, 'approve', '')).toThrow(/your own revision/);
		expect(reviewRevision(ana, r.id, 'approve', '').outcome).toBe('published');
	});

	it('loads the starter entries once, all waiting for approval', () => {
		const n = starterEntries().length;
		expect(n).toBeGreaterThan(3);
		expect(loadStarters()).toBe(n);
		expect(loadStarters()).toBe(0);
		expect(getMachineEntry('secrets-stay-out-of-git')).toBeNull();
	});
});
