import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MEMORIA_DIR } from '$app/env/private';

/**
 * Local mode: Memoria serves one project's knowledge from Markdown files kept
 * in its repository. No accounts and no review queue: the files on the branch
 * are what agents get, and review happens in git.
 */
export const LOCAL = !!MEMORIA_DIR;

/** The folder of entry files, as mounted. */
export const KNOWLEDGE_DIR = MEMORIA_DIR ?? '';

export interface LocalConfig {
	name: string;
	description: string;
	/** Where the folder sits in the repository, for display: ".memoria". */
	dir: string;
}

let cached: { at: number; config: LocalConfig } | null = null;

/** memoria.json in the folder: optional, read again at most once a second. */
export function localConfig(): LocalConfig {
	if (cached && Date.now() - cached.at < 1000) return cached.config;
	let raw: Partial<LocalConfig> = {};
	try {
		raw = JSON.parse(readFileSync(join(KNOWLEDGE_DIR, 'memoria.json'), 'utf8'));
	} catch {
		// No file, or not JSON: the defaults hold.
	}
	const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
	const config = {
		name: str(raw.name, 40) || 'Project',
		description:
			str(raw.description, 200) || 'What this project knows, for its developers and their agents.',
		dir: (str(raw.dir, 120) || '.memoria').replace(/\/+$/, '')
	};
	cached = { at: Date.now(), config };
	return config;
}
