import * as v from 'valibot';
import type { User } from './db/schema.ts';
import { MessageSchema, SlugSchema, parseContent, slugify } from './content.ts';
import {
	ActionError,
	changeTasks,
	contentOf,
	contextMarkdown,
	getEntryBySlug,
	mapMarkdown,
	getEntryPage,
	localPath,
	getMachineEntry,
	machineMarkdown,
	machineSkillMd,
	projectsMarkdown,
	propose,
	searchMachine,
	standardsFor,
	standardsMarkdown,
	todoMarkdown
} from './entries.ts';
import { agentInstructions } from './machine.ts';
import { fileMarkdown } from './importing.ts';
import { serializeMemoriaMarkdown } from './memoria-md.ts';
import { getSettings, saveSettings, serverName } from './settings.ts';
import { LOCAL } from './local/mode.ts';
import { DEMO } from './demo/mode.ts';
import { version } from '../../../package.json';
import type { Kind } from '#lib/entry.ts';

// A stateless MCP server over Streamable HTTP: every POST carries one JSON-RPC
// message and gets one JSON answer. No sessions, no server-sent events.

const VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];

/** The tools that change something: a demonstration does not offer them. */
const WRITES = ['task', 'propose'];

const kindProp = {
	type: 'string',
	enum: ['article', 'recipe', 'standard', 'skill', 'datasheet', 'plan']
};

function tools() {
	return [
		{
			name: 'context',
			title: 'Project context',
			description:
				"Call this first when you start work in a project. In one call: the project's datasheet (key facts, stack, code map, glossary, an index of its sections), what it uses and what uses it, its plans and open tasks, its features, recipes and skills in one line each, and the rules of the standards that apply to its stack. Without `project`, lists the project slugs.",
			inputSchema: {
				type: 'object',
				properties: {
					project: { type: 'string', description: "The project's slug, from `map`." },
					tags: {
						type: 'array',
						items: { type: 'string' },
						description: "Extra stack tags, besides the project's own."
					}
				}
			},
			annotations: { readOnlyHint: true, openWorldHint: false }
		},
		{
			name: 'map',
			title: 'Projects and features',
			description:
				'Every project and its features, one line each. With `query`, only the datasheets that match: use it to find where something such as authentication or a database layer was already built, to reuse it instead of writing it again.',
			inputSchema: {
				type: 'object',
				properties: {
					query: { type: 'string', description: 'A capability, e.g. "oauth login".' }
				}
			},
			annotations: { readOnlyHint: true, openWorldHint: false }
		},
		{
			name: 'standards',
			title: 'Standards that apply',
			description:
				"Every reviewed standard that applies to a project, as numbered MUST/SHOULD/MAY rules, in one call. Pass the project's stack as tags (languages, frameworks, tools). Call this before writing or reviewing code.",
			inputSchema: {
				type: 'object',
				properties: {
					tags: {
						type: 'array',
						items: { type: 'string' },
						description: 'e.g. ["typescript", "sveltekit", "docker"]'
					},
					space: { type: 'string', description: 'Limit to one space, e.g. "backend".' },
					project: {
						type: 'string',
						description: 'Also the standards specific to this project (its slug).'
					}
				}
			},
			annotations: { readOnlyHint: true, openWorldHint: false }
		},
		{
			name: 'search',
			title: 'Search',
			description:
				'Search reviewed entries. One line per match: slug, type, title, summary, size in tokens. Fetch one with `get`.',
			inputSchema: {
				type: 'object',
				properties: {
					query: { type: 'string', description: 'The problem or topic in a few words.' },
					kind: kindProp,
					limit: { type: 'integer', minimum: 1, maximum: 20, default: 5 }
				},
				required: ['query']
			},
			annotations: { readOnlyHint: true, openWorldHint: false }
		},
		{
			name: 'get',
			title: 'Get an entry',
			description:
				'A reviewed entry as compact Markdown. A datasheet comes as its key facts, stack, code map and an index of sections with their size in tokens; an article as its lead and an index of parts. Ask for only the sections you need with `section`. `full` returns everything.',
			inputSchema: {
				type: 'object',
				properties: {
					slug: { type: 'string' },
					section: {
						type: 'array',
						items: { type: 'string' },
						description: 'Datasheets and articles: ids from the index, e.g. ["architecture"].'
					},
					full: { type: 'boolean', default: false }
				},
				required: ['slug']
			},
			annotations: { readOnlyHint: true, openWorldHint: false }
		},
		{
			name: 'skill',
			title: 'Load a skill',
			description:
				'A reviewed skill as SKILL.md, followed by its supporting files. Follow its instructions when its description matches the task.',
			inputSchema: { type: 'object', properties: { slug: { type: 'string' } }, required: ['slug'] },
			annotations: { readOnlyHint: true, openWorldHint: false }
		},
		{
			name: 'todo',
			title: 'Open tasks',
			description:
				'The open tasks of active and planned plans, one line each, in every project or one. `get` a plan for its tasks’ details (commands, entries to create).',
			inputSchema: {
				type: 'object',
				properties: {
					project: { type: 'string', description: 'Only the tasks done in this project.' },
					who: {
						type: 'string',
						description: '"agent", or a person’s handle: only the tasks for them.'
					}
				}
			},
			annotations: { readOnlyHint: true, openWorldHint: false }
		},
		{
			name: 'task',
			title: 'Tick or add tasks',
			description:
				'Tick tasks you finished, untick, or add the tasks left to do (for a person: the exact commands, in `details`). Ticks reach other agents at once; new tasks after review. Start a plan with `propose`. Needs an API token.',
			inputSchema: {
				type: 'object',
				properties: {
					plan: { type: 'string', description: "The plan's slug." },
					tick: {
						type: 'array',
						items: { type: 'integer' },
						description: 'Task numbers, e.g. [4].'
					},
					untick: { type: 'array', items: { type: 'integer' } },
					add: {
						type: 'array',
						items: {
							type: 'object',
							properties: {
								text: { type: 'string', description: 'One line: what to do.' },
								who: { type: 'string', description: '"agent" or a person’s handle.' },
								project: { type: 'string', description: 'The project it is done in.' },
								details: { type: 'string', description: 'Markdown: commands, entries, checks.' }
							},
							required: ['text']
						}
					},
					message: { type: 'string', description: 'How you did it, or why it is needed.' }
				},
				required: ['plan']
			},
			annotations: {
				readOnlyHint: false,
				destructiveHint: false,
				idempotentHint: true,
				openWorldHint: false
			}
		},
		{
			name: 'source',
			title: 'Entry source',
			description:
				'An entry as Memoria Markdown, to edit and pass back to `propose`. Its front matter names the revision, so a change made meanwhile is caught. It may be unreviewed: read entries with `get`, not this.',
			inputSchema: { type: 'object', properties: { slug: { type: 'string' } }, required: ['slug'] },
			annotations: { readOnlyHint: true, openWorldHint: false }
		},
		{
			name: 'propose',
			title: 'Propose an entry',
			description: `File a new entry, or an edit, as Memoria Markdown. Propose only what you verified, and say how in \`message\`. To edit, start from \`source\`: its front matter names the revision, so a change made meanwhile is caught. ${LOCAL ? 'Here it writes the file in the repository, to commit.' : 'People review it before agents get it. Needs an API token.'}`,
			inputSchema: {
				type: 'object',
				properties: {
					markdown: {
						type: 'string',
						description:
							'Front matter (kind: article|recipe|standard|skill|datasheet|plan, slug, space, title, summary, tags, project, revision when editing), then one ## section per field (an article: its free text), as `source` returns them. A plan: target and stage (active|planned|done|dropped) in the front matter, its text, then ## Tasks as "- [ ] @agent +project What to do", details indented below.'
					},
					message: {
						type: 'string',
						description: 'What this revision changes, and how you verified it.'
					}
				},
				required: ['markdown']
			},
			annotations: {
				readOnlyHint: false,
				destructiveHint: false,
				idempotentHint: false,
				openWorldHint: false
			}
		}
	];
}

type Json = Record<string, unknown>;

const rpc = (id: unknown, result: unknown) => Response.json({ jsonrpc: '2.0', id, result });
const rpcError = (id: unknown, code: number, message: string, status = 200) =>
	Response.json({ jsonrpc: '2.0', id: id ?? null, error: { code, message } }, { status });
const text = (t: string, isError = false) => ({
	content: [{ type: 'text', text: t }],
	...(isError ? { isError } : {})
});

const str = (x: unknown) => (typeof x === 'string' ? x : undefined);
const kindOf = (x: unknown): Kind | undefined =>
	x === 'article' ||
	x === 'recipe' ||
	x === 'standard' ||
	x === 'skill' ||
	x === 'datasheet' ||
	x === 'plan'
		? x
		: undefined;

function callStandards(args: Json) {
	const tags = Array.isArray(args.tags)
		? args.tags.filter((t): t is string => typeof t === 'string')
		: [];
	const list = standardsFor({ tags, space: str(args.space), project: str(args.project) });
	return text(standardsMarkdown(list, tags, getSettings().name));
}

function callSearch(args: Json) {
	const query = str(args.query)?.trim();
	if (!query) return text('`query` is required.', true);
	const limit = Math.min(20, Math.max(1, Number(args.limit) || 5));
	const hits = searchMachine(query, limit, kindOf(args.kind));
	if (!hits.length) return text(`No reviewed entry matches "${query}".`);
	return text(
		hits
			.map(
				(m) =>
					`${m.slug} (${m.kind}) — ${m.content.title}. ${m.content.summary} (${m.tokens} tokens)`
			)
			.join('\n')
	);
}

function callGet(args: Json) {
	const slug = str(args.slug)?.trim();
	if (!slug) return text('`slug` is required.', true);
	const m = getMachineEntry(slug);
	if (!m) return text(`No reviewed entry "${slug}". Use \`search\` to find one.`, true);
	const section = Array.isArray(args.section)
		? args.section.filter((x): x is string => typeof x === 'string')
		: (str(args.section)?.split(',') ?? []);
	return text(
		machineMarkdown(m, {
			full: args.full === true,
			sections: section.map((x) => x.trim()).filter(Boolean)
		})
	);
}

function callContext(args: Json) {
	const project = str(args.project)?.trim().toLowerCase();
	const name = getSettings().name;
	if (!project) return text(projectsMarkdown(name));
	const tags = Array.isArray(args.tags)
		? args.tags.filter((t): t is string => typeof t === 'string')
		: [];
	return text(contextMarkdown(project, tags, name));
}

function callTodo(args: Json) {
	const who = str(args.who)?.trim().toLowerCase().replace(/^@/, '');
	return text(
		todoMarkdown(
			{ project: str(args.project)?.trim().toLowerCase() || undefined, who: who || undefined },
			getSettings().name
		)
	);
}

const ints = (x: unknown) =>
	Array.isArray(x) ? x.map(Number).filter((n) => Number.isInteger(n) && n > 0) : [];

const READ_ONLY = 'This is a demonstration: it can be read, not changed.';

function callTask(args: Json, author: User | null, origin: string) {
	if (DEMO) return text(READ_ONLY, true);
	if (!author)
		return text(
			`\`task\` needs an API token: create one at ${origin}/settings and send it as "Authorization: Bearer <token>".`,
			true
		);
	const plan = str(args.plan)?.trim().toLowerCase();
	if (!plan) return text('`plan` is required.', true);
	const add = Array.isArray(args.add)
		? args.add
				.filter((t): t is Json => !!t && typeof t === 'object')
				.map((t) => ({
					text: str(t.text) ?? '',
					who: str(t.who) ?? '',
					project: str(t.project) || null,
					details: str(t.details) ?? ''
				}))
		: [];
	try {
		const r = changeTasks(author, plan, {
			tick: ints(args.tick),
			untick: ints(args.untick),
			add,
			message: str(args.message)
		});
		return text(LOCAL ? `${r.said} Commit ${localPath(plan)} with your change.` : r.said);
	} catch (e) {
		if (e instanceof ActionError) {
			const findings = e.findings
				.filter((f) => f.severity === 'block')
				.map((f) => `- ${f.field}: ${f.message}`);
			return text([e.message, ...findings].join('\n'), true);
		}
		throw e;
	}
}

function callMap(args: Json) {
	return text(mapMarkdown(str(args.query) ?? '', getSettings().name));
}

function callSkill(args: Json, origin: string) {
	const slug = str(args.slug)?.trim();
	if (!slug) return text('`slug` is required.', true);
	const m = getMachineEntry(slug);
	if (!m) return text(`No reviewed entry "${slug}". Use \`search\` to find one.`, true);
	// A [[link]] does not say what it points to: an agent that took a recipe for a
	// skill gets the recipe rather than a refusal and a second call.
	if (m.kind !== 'skill')
		return text(
			`"${slug}" is a ${m.kind}, not a skill. Here it is as \`get\` gives it.\n\n${machineMarkdown(m)}`
		);
	const parts = [machineSkillMd(m)];
	for (const f of m.content.files) parts.push(`--- ${f.path}\n${f.content}`);
	parts.push(`Install it as a folder: ${origin}/e/${slug}/skill.zip`);
	return text(parts.join('\n\n'));
}

function callSource(args: Json) {
	const slug = str(args.slug)?.trim();
	if (!slug) return text('`slug` is required.', true);
	const found = getEntryPage(slug);
	if (!found) return text(`No entry "${slug}".`, true);
	const { entry: e, space, revision } = found;
	return text(
		serializeMemoriaMarkdown(e.kind, contentOf(revision), {
			slug: e.slug,
			space: space.slug,
			revision: revision.number
		})
	);
}

function proposeMarkdown(src: string, message: string | undefined, author: User, origin: string) {
	const filed = fileMarkdown(author, src, message);
	const notes = filed.warnings.map((w) => `- ${w}`);
	if (!filed.ok) {
		const lines = [
			filed.error,
			...Object.entries(filed.issues ?? {}).map(([k, m]) => `- ${k}: ${m}`),
			...(filed.findings ?? [])
				.filter((f) => f.severity === 'block')
				.map((f) => `- ${f.field}: ${f.message}`),
			...notes
		];
		return text(lines.join('\n'), true);
	}
	return text(
		[filedMessage(filed.entry.slug, filed.revision, filed.immediate, origin), ...notes].join('\n')
	);
}

/** What the agent tells the user after filing: the review link, or the file to commit. */
function filedMessage(
	slug: string,
	revision: { id: number; number: number; lint: unknown[] },
	immediate: boolean,
	origin: string
) {
	const flags = revision.lint.length
		? ` The automated checks flagged ${revision.lint.length} item(s) for reviewers.`
		: '';
	if (LOCAL)
		return `Wrote ${localPath(slug)}. Agents here get it now; commit it with your change so it is reviewed with the code.${flags}`;
	const state = immediate
		? 'It is live for people; agents get it once it is reviewed.'
		: 'It is published once it is approved.';
	return `Filed r${revision.number} of ${slug}. ${state}${flags} ${origin}/r/${revision.id}`;
}

function callPropose(args: Json, author: User | null, origin: string) {
	if (DEMO) return text(READ_ONLY, true);
	if (!author) {
		return text(
			`\`propose\` needs an API token: create one at ${origin}/settings and send it as "Authorization: Bearer <token>".`,
			true
		);
	}
	const markdown = str(args.markdown);
	if (markdown?.trim()) return proposeMarkdown(markdown, str(args.message), author, origin);
	if (!str(args.title) || !str(args.summary) || !Array.isArray(args.tags))
		return text('Pass `markdown`, or at least `title`, `summary`, `tags` and `message`.', true);
	const edit = str(args.edit);
	const kind = kindOf(args.kind) ?? 'recipe';
	const existing = edit ? getEntryBySlug(edit) : null;
	if (edit && !existing) return text(`No entry "${edit}" to edit.`, true);
	const effectiveKind = existing?.kind ?? kind;
	const parsed = parseContent(effectiveKind, {
		title: args.title,
		summary: args.summary,
		environment: args.environment ?? [],
		trigger: args.trigger ?? '',
		steps: args.steps ?? '',
		verify: args.verify ?? '',
		pitfalls: args.pitfalls ?? [],
		rules: args.rules ?? [],
		examples: args.examples ?? '',
		files: args.files ?? [],
		notes: args.notes ?? '',
		tags: args.tags,
		verifiedOn: str(args.verified_on) || null
	});
	if (!parsed.ok)
		return text(
			Object.entries(parsed.issues)
				.map(([k, m]) => `${k}: ${m}`)
				.join('\n'),
			true
		);
	// Local mode keeps no history of its own: the commit message says why.
	const message = v.safeParse(
		MessageSchema,
		str(args.message) || (LOCAL ? 'Filed by an agent' : '')
	);
	if (!message.success) return text(`message: ${message.issues[0].message}`, true);

	let slug: string | undefined;
	if (!edit) {
		const s = v.safeParse(SlugSchema, str(args.slug) ?? slugify(parsed.content.title));
		if (!s.success) return text(`slug: ${s.issues[0].message}`, true);
		slug = s.output;
	}

	try {
		const { entry, revision, immediate } = propose(author, {
			content: parsed.content,
			message: message.output,
			slug,
			kind,
			space: str(args.space),
			entrySlug: edit
		});
		return text(filedMessage(entry.slug, revision, immediate, origin));
	} catch (e) {
		if (e instanceof ActionError) {
			const findings = e.findings
				.filter((f) => f.severity === 'block')
				.map((f) => `- ${f.field}: ${f.message}`);
			return text([e.message, ...findings].join('\n'), true);
		}
		throw e;
	}
}

export async function handleMcp(
	request: Request,
	origin: string,
	caller: User | null
): Promise<Response> {
	// Browsers must not drive this endpoint from other sites (DNS rebinding).
	const from = request.headers.get('origin');
	if (from && from !== origin) return rpcError(null, -32600, 'Origin not allowed', 403);

	let msg: Json;
	try {
		msg = await request.json();
	} catch {
		return rpcError(null, -32700, 'Parse error', 400);
	}
	if (Array.isArray(msg)) return rpcError(null, -32600, 'Batches are not supported', 400);
	if (!msg || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string')
		return new Response(null, { status: 202 });

	const { id, method } = msg;
	const params = (msg.params ?? {}) as Json;
	if (id === undefined || id === null) return new Response(null, { status: 202 });

	switch (method) {
		case 'initialize': {
			const asked = str(params.protocolVersion);
			if (!LOCAL && !getSettings().agentSeen) saveSettings({ agentSeen: true });
			return rpc(id, {
				protocolVersion: asked && VERSIONS.includes(asked) ? asked : VERSIONS[0],
				capabilities: { tools: { listChanged: false } },
				serverInfo: { name: serverName(), title: getSettings().name, version },
				instructions: agentInstructions()
			});
		}
		case 'ping':
			return rpc(id, {});
		case 'tools/list':
			return rpc(id, { tools: DEMO ? tools().filter((t) => !WRITES.includes(t.name)) : tools() });
		case 'tools/call': {
			const name = str(params.name);
			const args = (params.arguments ?? {}) as Json;
			if (name === 'context') return rpc(id, callContext(args));
			if (name === 'map') return rpc(id, callMap(args));
			if (name === 'todo') return rpc(id, callTodo(args));
			if (name === 'task') return rpc(id, callTask(args, caller, origin));
			if (name === 'standards') return rpc(id, callStandards(args));
			if (name === 'search') return rpc(id, callSearch(args));
			if (name === 'get') return rpc(id, callGet(args));
			if (name === 'skill') return rpc(id, callSkill(args, origin));
			if (name === 'source') return rpc(id, callSource(args));
			if (name === 'propose') return rpc(id, callPropose(args, caller, origin));
			return rpcError(id, -32602, `Unknown tool: ${name}`);
		}
		default:
			return rpcError(id, -32601, `Method not found: ${method}`);
	}
}
