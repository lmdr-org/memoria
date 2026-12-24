import { describe, expect, it } from 'vitest';
import { instanceSlug, relink } from './sync.ts';
import { emptyContent } from '#lib/entry.ts';

describe('repository sync', () => {
	it('gives a repository’s slugs its space’s name, once', () => {
		expect(instanceSlug('authentication', 'memoria')).toBe('memoria-authentication');
		expect(instanceSlug('memoria', 'memoria')).toBe('memoria');
		expect(instanceSlug('memoria-local-mode', 'memoria')).toBe('memoria-local-mode');
	});

	it('renames links between synced entries and leaves the others', () => {
		const map = new Map([['auth', 'memoria-auth']]);
		const c = relink(
			{
				...emptyContent(),
				facts: ['See [[auth]] and [[conventional-commits]].'],
				sections: [{ title: 'Flow', body: 'Uses [[auth|the login]].' }]
			},
			map
		);
		expect(c.facts[0]).toBe('See [[memoria-auth]] and [[conventional-commits]].');
		expect(c.sections[0].body).toBe('Uses [[memoria-auth|the login]].');
	});
});
