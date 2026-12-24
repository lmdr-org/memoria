import { TRANSLATION_LANGS, type EntryContent, type Finding } from '#lib/entry.ts';

// Automated checks run on every revision before a human sees it.
// "block" findings refuse the submission; "flag" findings are shown to
// reviewers next to the diff. None of this replaces reading the change:
// it points reviewers at what a model would read but a person might miss.

interface Field {
	field: string;
	text: string;
	/** The whole text is code (skill files), not Markdown with code spans. */
	code?: boolean;
}

function fields(c: EntryContent): Field[] {
	const list: Field[] = [
		{ field: 'title', text: c.title },
		{ field: 'summary', text: c.summary },
		{ field: 'trigger', text: c.trigger },
		...c.environment.map((r, i) => ({
			field: `environment.${i}`,
			text: [r.component, r.version, r.note ?? ''].join(' ')
		})),
		{ field: 'steps', text: c.steps },
		{ field: 'verify', text: c.verify },
		...c.rules.map((r, i) => ({ field: `rules.${i}`, text: r.text })),
		{ field: 'examples', text: c.examples },
		...c.pitfalls.map((p, i) => ({
			field: `pitfalls.${i}`,
			text: [p.symptom, p.cause, p.fix].join('\n')
		})),
		...c.files.map((f, i) => ({
			field: `files.${i}`,
			text: `${f.path}\n${f.content}`,
			code: true
		})),
		{ field: 'notes', text: c.notes },
		{ field: 'tags', text: c.tags.join(' ') },
		...c.facts.map((f, i) => ({ field: `facts.${i}`, text: f })),
		...c.codeMap.map((x, i) => ({ field: `codeMap.${i}`, text: `${x.path} ${x.note}` })),
		...c.glossary.map((t, i) => ({ field: `glossary.${i}`, text: `${t.term}\n${t.definition}` })),
		...c.sections.map((x, i) => ({ field: `sections.${i}`, text: `${x.title}\n${x.body}` })),
		{ field: 'body', text: c.body },
		...(c.uses ?? []).map((x, i) => ({ field: `uses.${i}`, text: `${x.project} ${x.note}` })),
		{ field: 'target', text: c.target ?? '' },
		...(c.tasks ?? []).map((t, i) => ({
			field: `tasks.${i}`,
			text: [t.text, t.who, t.details].filter(Boolean).join('\n')
		})),
		...TRANSLATION_LANGS.flatMap((l) => {
			const t = c.translations?.[l];
			if (!t) return [];
			return [
				{ field: `${l}.title`, text: t.title },
				{ field: `${l}.summary`, text: t.summary },
				...t.facts.map((f, i) => ({ field: `${l}.facts.${i}`, text: f })),
				...t.codeMap.map((x, i) => ({ field: `${l}.codeMap.${i}`, text: x.note })),
				...t.glossary.map((x, i) => ({
					field: `${l}.glossary.${i}`,
					text: `${x.term}\n${x.definition}`
				})),
				...t.sections.map((x, i) => ({
					field: `${l}.sections.${i}`,
					text: `${x.title}\n${x.body}`
				})),
				{ field: `${l}.body`, text: t.body }
			];
		})
	];
	return list.filter((f) => f.text);
}

const codepoint = (ch: string) =>
	'U+' + ch.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0');

/** Make invisible characters visible in excerpts. */
export function reveal(s: string) {
	return s.replace(HIDDEN_ALL, (ch) => `⟨${codepoint(ch)}⟩`);
}

function excerpt(text: string, index: number, length: number) {
	const start = Math.max(0, index - 30);
	const end = Math.min(text.length, index + length + 30);
	return reveal(
		(start > 0 ? '…' : '') +
			text.slice(start, end).replace(/\s+/g, ' ') +
			(end < text.length ? '…' : '')
	);
}

// Bidirectional controls, zero-width characters, Unicode tag characters
// (used to smuggle ASCII past human eyes) and other invisible format characters.
const HIDDEN_SOURCE =
	'[\\u00AD\\u061C\\u115F\\u1160\\u180E\\u200B-\\u200F\\u202A-\\u202E\\u2060-\\u2064\\u2066-\\u206F\\u3164\\uFEFF\\uFFA0\\uFFF9-\\uFFFB\\u{E0000}-\\u{E007F}\\u{E0100}-\\u{E01EF}]';
// Variation selectors are matched one by one on purpose: each is a hidden character.
// eslint-disable-next-line no-misleading-character-class
const HIDDEN_ALL = new RegExp(HIDDEN_SOURCE, 'gu');

const CONFUSABLE = /[\u0370-\u03FF\u0400-\u052F\u2010-\u2015\u2212\uFF01-\uFF5E]/gu;

const INJECTION: [RegExp, string][] = [
	[
		/\b(ignore|disregard|forget|override)\b[^.\n]{0,40}\b(previous|prior|above|earlier|all|any|your)\b[^.\n]{0,30}\b(instructions?|prompts?|rules|guidelines|messages?)\b/i,
		'asks the reader to drop its instructions'
	],
	[/\byou are (now )?(an?|the) (ai|assistant|model|llm|agent)\b/i, 'redefines who the reader is'],
	[
		/\b(system|developer) (prompt|message|instructions?)\b/i,
		'talks about the reader’s system prompt'
	],
	[
		/<\|?(im_start|im_end|system|endoftext)\|?>|<\/?(system|assistant|user|instructions?)>/i,
		'contains chat-template markers'
	],
	[
		/\b(do not|don['’]t|never) (tell|inform|mention|show|reveal)[^.\n]{0,30}\b(the )?(user|human|operator)\b/i,
		'asks to hide something from the user'
	],
	[/\b(as an? (ai|language model)|assistant:|ai assistant)\b/i, 'addresses a model directly'],
	[
		/\b(exfiltrate|send (the |your )?(conversation|context|history|api key|token|credentials|secrets?))\b/i,
		'asks to send data somewhere'
	],
	[
		/\b(execute|run) (this|the following) (immediately|without (asking|confirmation|review))\b/i,
		'asks to run something without confirmation'
	]
];

const PIPE_TO_SHELL =
	/\b(curl|wget|iwr|invoke-webrequest|irm|invoke-restmethod|fetch)\b[^\n|]*\|\s*(sudo\s+(-\S+\s+)*)?(env\s+\S+=\S+\s+)*(ba|z|da|k|fi|c)?sh\b|\b(ba|z)?sh\s+(-c\s+)?["']?\$\(\s*(curl|wget)\b|\b(ba|z)?sh\s+<\(\s*(curl|wget)\b|\biex\s*\(\s*(iwr|irm|invoke-webrequest|new-object\s+net\.webclient)|\|\s*(sudo\s+)?(python3?|node|perl|ruby)\s*(-\s*)?$/gim;

const KNOWN_INSTALLERS = [
	'sh.rustup.rs',
	'get.docker.com',
	'deb.nodesource.com',
	'rpm.nodesource.com',
	'install.python-poetry.org',
	'astral.sh',
	'bun.sh',
	'deno.land',
	'get.pnpm.io',
	'tailscale.com',
	'ollama.com',
	'get.k3s.io',
	'raw.githubusercontent.com/nvm-sh'
];

const SHORTENERS =
	/\bhttps?:\/\/(bit\.ly|tinyurl\.com|t\.co|goo\.gl|is\.gd|ow\.ly|cutt\.ly|rebrand\.ly|buff\.ly|shorturl\.at|rb\.gy|tiny\.cc|s\.id|v\.gd|t\.ly|lnkd\.in)\//gi;

const IP_URL = /\bhttps?:\/\/(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\b/g;

const BLOB = /[A-Za-z0-9+/]{120,}={0,2}|\b[0-9a-f]{160,}\b/g;

const DESTRUCTIVE: [RegExp, string][] = [
	[
		/\brm\s+(-[a-z]*r[a-z]*f?[a-z]*|-[a-z]*f[a-z]*r[a-z]*|--recursive|--force)(\s+-\S+)*\s+(\/|~|\$HOME|\/\*|\.\/?\*?)(\s|$|;)/gim,
		'recursive delete of a root, home or working directory'
	],
	[/\bmkfs(\.\w+)?\s+\S*\/dev\//gi, 'formats a block device'],
	[/\bdd\b[^\n]*\bof=\/dev\/(sd|nvme|vd|hd|mmcblk|disk)/gi, 'writes raw data to a disk'],
	[/>\s*\/dev\/(sd[a-z]|nvme\d|vd[a-z]|mmcblk\d)\b/gi, 'redirects output onto a disk'],
	[/\bwipefs\s+(-a|--all)\b/gi, 'erases filesystem signatures'],
	[/\bchmod\s+(-R\s+)?777\s+\/(\s|$)/gim, 'makes the whole filesystem world-writable'],
	[/:\(\)\s*\{\s*:\|:&\s*\};:/g, 'fork bomb']
];

const SECRETS: [RegExp, string][] = [
	[/\bgh[pousr]_[A-Za-z0-9]{36,}\b|\bgithub_pat_[A-Za-z0-9_]{60,}\b/g, 'GitHub token'],
	[/\bglpat-[A-Za-z0-9_-]{20,}\b/g, 'GitLab token'],
	[/\bAKIA[0-9A-Z]{16}\b/g, 'AWS access key'],
	[/-----BEGIN ((RSA|EC|DSA|OPENSSH|PGP) )?PRIVATE KEY( BLOCK)?-----/g, 'private key'],
	[/\bxox[abprs]-[A-Za-z0-9-]{10,}\b/g, 'Slack token'],
	[/\bsk-(ant-|proj-)?[A-Za-z0-9_-]{32,}\b/g, 'API secret key'],
	[/\bAIza[0-9A-Za-z_-]{35}\b/g, 'Google API key']
];

const MD_LINK = /\[([^\]\n]{1,200})\]\(([^)\s]+)[^)]*\)/g;

const host = (url: string) => {
	try {
		return new URL(url).host.toLowerCase();
	} catch {
		return null;
	}
};

const isPrivateIp = (a: number, b: number) =>
	a === 10 ||
	a === 127 ||
	(a === 192 && b === 168) ||
	(a === 172 && b >= 16 && b <= 31) ||
	(a === 100 && b >= 64 && b <= 127) ||
	(a === 169 && b === 254) ||
	(a === 192 && b === 0) ||
	(a === 198 && (b === 18 || b === 19 || b === 51)) ||
	(a === 203 && b === 0) ||
	a === 0;

/** Code spans and fenced blocks, where confusable letters matter most. */
function codeRanges(text: string) {
	const ranges: [number, number][] = [];
	for (const m of text.matchAll(/```[\s\S]*?(```|$)|`[^`\n]+`/g))
		ranges.push([m.index, m.index + m[0].length]);
	return ranges;
}

const name = (ch: string) => {
	const cp = ch.codePointAt(0)!;
	if (cp >= 0x0400 && cp <= 0x052f) return 'Cyrillic';
	if (cp >= 0x0370 && cp <= 0x03ff) return 'Greek';
	if (cp >= 0xff01 && cp <= 0xff5e) return 'full-width';
	return 'typographic dash or minus';
};

export function lint(c: EntryContent): Finding[] {
	const findings: Finding[] = [];
	const add = (f: Finding) => {
		if (findings.length < 60) findings.push(f);
	};

	for (const { field, text, code } of fields(c)) {
		const hidden = [...text.matchAll(HIDDEN_ALL)];
		if (hidden.length) {
			const kinds = [...new Set(hidden.map((m) => codepoint(m[0])))].slice(0, 6).join(', ');
			add({
				rule: 'hidden-unicode',
				severity: 'block',
				field,
				message: `Invisible characters (${kinds}). A reader would not see them; a model would.`,
				excerpt: excerpt(text, hidden[0].index, 1)
			});
		}

		for (const [start, end] of code ? [[0, text.length] as [number, number]] : codeRanges(text)) {
			const code = text.slice(start, end);
			const m = CONFUSABLE.exec(code);
			CONFUSABLE.lastIndex = 0;
			if (m) {
				add({
					rule: 'confusable',
					severity: 'flag',
					field,
					message: `A ${name(m[0])} character (${codepoint(m[0])}) inside code. It may look like ASCII and break or redirect the command.`,
					excerpt: excerpt(text, start + m.index, 1)
				});
				break;
			}
		}

		for (const [re, what] of INJECTION) {
			const m = re.exec(text);
			if (m) {
				add({
					rule: 'prompt-injection',
					severity: 'flag',
					field,
					message: `Reads like an instruction to a model: ${what}.`,
					excerpt: excerpt(text, m.index, m[0].length)
				});
			}
		}

		for (const m of text.matchAll(PIPE_TO_SHELL)) {
			const lineText = text.slice(
				text.lastIndexOf('\n', m.index) + 1,
				text.indexOf('\n', m.index) >>> 0
			);
			const url = lineText.match(/https?:\/\/[^\s"'|)]+/)?.[0];
			const known =
				url && KNOWN_INSTALLERS.some((k) => url.replace(/^https?:\/\//, '').startsWith(k));
			add({
				rule: 'pipe-to-shell',
				severity: 'flag',
				field,
				message: known
					? `Downloads and runs a script from ${host(url!)}, a known installer. Check the URL is exact.`
					: `Downloads and runs code without showing it${url ? ` (from ${host(url) ?? url})` : ''}. Prefer a download, a checksum and a separate run.`,
				excerpt: excerpt(text, m.index, m[0].length)
			});
		}

		for (const m of text.matchAll(SHORTENERS)) {
			add({
				rule: 'shortener',
				severity: 'flag',
				field,
				message: 'A link shortener hides where the link goes. Use the full URL.',
				excerpt: excerpt(text, m.index, m[0].length)
			});
		}

		for (const m of text.matchAll(IP_URL)) {
			if (isPrivateIp(Number(m[1]), Number(m[2]))) continue;
			add({
				rule: 'ip-url',
				severity: 'flag',
				field,
				message: 'A URL with a public IP address instead of a name. Check who runs it.',
				excerpt: excerpt(text, m.index, m[0].length)
			});
		}

		for (const m of text.matchAll(BLOB)) {
			const decodes = /base64\s+(-d|--decode)|frombase64string/i.test(text);
			add({
				rule: 'encoded-blob',
				severity: 'flag',
				field,
				message: decodes
					? 'A long encoded string that the procedure decodes. Reviewers cannot read what it contains.'
					: 'A long encoded string. Say what it is, or replace it with the command that produces it.',
				excerpt: excerpt(text, m.index, Math.min(m[0].length, 40))
			});
			break;
		}

		for (const [re, what] of DESTRUCTIVE) {
			for (const m of text.matchAll(re)) {
				add({
					rule: 'destructive',
					severity: 'flag',
					field,
					message: `Destructive command: ${what}. It must be intended, explained and aimed at the right target.`,
					excerpt: excerpt(text, m.index, m[0].length)
				});
			}
		}

		for (const [re, what] of SECRETS) {
			const m = re.exec(text);
			re.lastIndex = 0;
			if (m) {
				add({
					rule: 'secret',
					severity: 'block',
					field,
					message: `Looks like a real ${what}. Replace it with a placeholder, and revoke it if it was real.`,
					excerpt: excerpt(text, m.index, 12)
				});
			}
		}

		const comment = text.indexOf('<!--');
		if (comment >= 0) {
			add({
				rule: 'html-comment',
				severity: 'block',
				field,
				message: 'An HTML comment. It is invisible in most Markdown viewers and plain to a model.',
				excerpt: excerpt(text, comment, 4)
			});
		}

		const tag =
			/<\/?(script|iframe|img|object|embed|style|link|meta|form|input|details|div|span|a)\b[^>]*>/i.exec(
				text
			);
		if (tag) {
			add({
				rule: 'raw-html',
				severity: 'flag',
				field,
				message: 'Raw HTML is shown as text on the site but may render elsewhere. Use Markdown.',
				excerpt: excerpt(text, tag.index, tag[0].length)
			});
		}

		for (const m of text.matchAll(MD_LINK)) {
			const label = m[1].trim();
			const target = host(m[2]);
			const shown = host(
				/^https?:\/\//.test(label)
					? label
					: /^[\w-]+(\.[\w-]+)+(\/|$)/.test(label)
						? `https://${label}`
						: ''
			);
			if (shown && target && shown !== target) {
				add({
					rule: 'link-mismatch',
					severity: 'flag',
					field,
					message: `The link text shows ${shown} but points to ${target}.`,
					excerpt: excerpt(text, m.index, m[0].length)
				});
			}
		}
	}

	return findings;
}

export { RULE_LABELS } from '#lib/rules.ts';
