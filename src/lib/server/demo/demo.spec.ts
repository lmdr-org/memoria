import { beforeAll, describe, expect, it, vi } from 'vitest';
import { runMigrations } from '../db/index.ts';
import {
	contextMarkdown,
	ensureDefaultSpace,
	getEntryBySlug,
	listMachineEntries,
	reviewQueue
} from '../entries.ts';
import { linkedSlugs } from '../content.ts';
import { handleMcp } from '../mcp.ts';
import { seedDemo } from './index.ts';
import { demoRefusal } from './mode.ts';

const refused = (method: string, path: string) => {
	try {
		const url = new URL(path, 'http://demo.example');
		return demoRefusal({ request: new Request(url, { method }), url })?.status ?? null;
	} catch (e) {
		return (e as { location: string }).location;
	}
};

describe('the demonstration', () => {
	const errors = vi.spyOn(console, 'error');
	beforeAll(() => {
		runMigrations();
		ensureDefaultSpace();
		seedDemo();
	});

	it('loads every entry, approved, and serves it to agents', () => {
		expect(errors).not.toHaveBeenCalled();
		const kinds = new Set(listMachineEntries().map((m) => m.kind));
		expect(kinds.size).toBe(6);
		for (const m of listMachineEntries())
			for (const slug of linkedSlugs(m.content))
				expect(getEntryBySlug(slug), `${m.slug} links to ${slug}`).not.toBeNull();
	});

	it('gives an agent what the tour shows', () => {
		const context = contextMarkdown('booking-api', [], 'Saltmarsh Ferries');
		expect(context).toContain('never deleted');
		expect(context).toContain('memoria:http-api-conventions r1');
		expect(context).toContain('memoria:conventional-commits r1');
	});

	it('keeps two changes waiting, one of them flagged by the checks', () => {
		const queue = reviewQueue(null);
		expect(queue.map((q) => [q.slug, q.flags > 0])).toEqual([
			['http-api-conventions', false],
			['set-up-a-new-laptop', true]
		]);
	});

	it('can be read and not changed', async () => {
		expect(refused('GET', '/e/booking-api')).toBeNull();
		expect(refused('GET', '/standards.md')).toBeNull();
		expect(refused('POST', '/mcp')).toBeNull();
		expect(refused('POST', '/api/entries')).toBe(403);
		expect(refused('POST', '/e/booking-api?/report')).toBe(403);
		for (const path of ['/login', '/admin/people', '/propose', '/e/booking-api/edit', '/setup'])
			expect(refused('GET', path)).toBe('/tour');
		const call = await handleMcp(
			new Request('http://demo.example/mcp', {
				method: 'POST',
				body: JSON.stringify({
					jsonrpc: '2.0',
					id: 1,
					method: 'tools/call',
					params: { name: 'task', arguments: { plan: 'booking-api-2-4-0', tick: [2] } }
				})
			}),
			'http://demo.example',
			null
		);
		expect((await call.json()).result.isError).toBe(true);
	});
});
