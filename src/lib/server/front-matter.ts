/**
 * The head of a Memoria Markdown file is YAML to everyone else: GitHub, GitLab,
 * editors, site generators. Memoria reads it line by line and forgives more, so
 * a head it accepts can be one they refuse. This says where, and why.
 */

const HEAD = /^\uFEFF?---[ \t]*\n([\s\S]*?)\n---[ \t]*(?:\n|$)/;

export function splitFrontMatter(src: string) {
	const m = HEAD.exec(src);
	return m ? { head: m[1], body: src.slice(m[0].length) } : { head: null, body: src };
}

/** Why YAML refuses a value written as it is, or null. */
function refused(raw: string): string | null {
	const v = raw.trim();
	if (!v || v.startsWith('#')) return null;
	const end = String.raw`\s*(?:\s#.*)?$`;
	const quoted = 'it opens a quote that does not close at the end of the value';
	if (v[0] === '"') return new RegExp(String.raw`^"(?:[^"\\]|\\.)*"` + end).test(v) ? null : quoted;
	if (v[0] === "'") return new RegExp(`^'(?:[^']|'')*'` + end).test(v) ? null : quoted;
	if (v[0] === '[' || v[0] === '{') {
		const close = v[0] === '[' ? String.raw`\]` : String.raw`\}`;
		return new RegExp(close + end).test(v)
			? null
			: `it starts with “${v[0]}” and does not end there`;
	}
	if (/^[|>][+-]?\d?[+-]?\s*(#.*)?$/.test(v)) return null;
	if (/^[,\]}&*!|>%@`]/.test(v)) return `it starts with “${v[0]}”, which YAML reserves`;
	if (/^[-?:](?:\s|$)/.test(v)) return `it starts with “${v[0]} ”, which YAML reserves`;
	const plain = v.replace(/\s#.*$/, '').trim();
	if (/:\s/.test(plain)) return 'it holds a colon followed by a space';
	if (plain.endsWith(':')) return 'it ends with a colon';
	return null;
}

/** What a YAML parser refuses in a file's front matter, one sentence each. */
export function yamlIssues(src: string): string[] {
	const { head } = splitFrontMatter(src.replace(/\r\n?/g, '\n'));
	const issues: string[] = [];
	const seen = new Set<string>();
	let key = '';
	/** Inside a value that runs over several lines, where anything goes. */
	let block = false;
	for (const line of head?.split('\n') ?? []) {
		if (!line.trim() || /^\s*#/.test(line)) continue;
		const item = /^(\s*)-\s+(.*)$/.exec(line);
		if (item && key && !block) {
			const why = refused(item[2]);
			if (why) issues.push(`${key}: put “${item[2].trim()}” in double quotes, ${why}.`);
			continue;
		}
		if (/^\s/.test(line)) continue;
		const kv = /^([^\s:#][^:]*?)\s*:(?:\s+(.*))?$/.exec(line);
		if (!kv) {
			issues.push(`“${line.trim()}” is not a “key: value” line.`);
			continue;
		}
		key = kv[1];
		block = /^[|>]/.test(kv[2] ?? '');
		if (seen.has(key)) issues.push(`${key}: given twice.`);
		seen.add(key);
		const why = refused(kv[2] ?? '');
		if (why) issues.push(`${key}: put the value in double quotes, ${why}.`);
	}
	return issues;
}
