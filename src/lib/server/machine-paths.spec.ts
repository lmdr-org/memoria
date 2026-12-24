import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MACHINE } from './machine-paths.ts';

/** Every endpoint of the app, as a path someone would fetch. */
const endpoints = readdirSync('src/routes', { recursive: true, encoding: 'utf8' })
	.filter((f) => f.endsWith('+server.ts'))
	.map((f) => '/' + f.replace(/\/\+server\.ts$/, ''))
	.map((f) => f.replace(/\[\.\.\.\w+\]/g, 'a/b.txt').replace(/\[\w+\]/g, 'some-slug'));

/** Endpoints for browsers and probes, which carry no API token. */
const NOT_FOR_AGENTS = /^\/(login\/|logout$|healthz$)/;

describe('endpoints for agents', () => {
	it('reads an API token on every endpoint but sign-in and health', () => {
		expect(endpoints).toContain('/todo.md');
		expect(endpoints.filter((p) => !NOT_FOR_AGENTS.test(p) && !MACHINE.test(p))).toEqual([]);
	});

	it('leaves pages to the sign-in redirect', () => {
		const pages = ['/', '/todo', '/graph', '/e/some-slug', '/e/some-slug/edit', '/connect'];
		expect(pages.filter((p) => MACHINE.test(p))).toEqual([]);
	});
});
