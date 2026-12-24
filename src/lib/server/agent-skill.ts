/**
 * The Claude Code skill that files entries into this Memoria, with its URL and
 * name baked in. Served at /connect/SKILL.md; /connect gives the install
 * command. Each instance has its own name, so an organisation's and a
 * project's skills can be installed side by side.
 */
export function filingSkill(o: {
	origin: string;
	name: string;
	server: string;
	local: { dir: string } | null;
}) {
	return o.local ? localSkill(o, o.local.dir) : instanceSkill(o);
}

type Skill = { origin: string; name: string; server: string };

const KINDS = `## 2. Choose the kind, one problem per entry

- **recipe**: solves one problem. Versions it applies to, numbered steps, how to verify, pitfalls.
- **standard**: rules of the house, MUST / SHOULD / MAY, applied wherever its tags match. Tag \`all\` for everywhere.
- **skill**: a procedure for an agent: when to use it, instructions, supporting files.
- **datasheet**: describes a project (\`about: project\`), one of its features such as authentication or database access (\`about: feature\`), or business knowledge (\`about: domain\`): key facts, stack, code map, glossary, then free sections. A feature names its project with \`project: <slug>\`.
- **article**: explains a subject to people, like a good README or a wiki page: the context, why things are the way they are, how they fit, concrete examples of use. Free Markdown. Name its project with \`project: <slug>\` when it is about one.
- **plan**: work still to do in a project, one plan per version (\`target: 0.7.0\`) or workstream: why, how, open questions, then its tasks. A task for a person (a secret to create, a deploy, a merge) carries the exact commands and entries in its details, never secret values. Tick tasks as they are done.

A project datasheet names its suite with \`part_of: <slug>\` and the projects it is built on under \`## Uses\` (\`| Project | What for |\`): they draw the graph of projects.

A long guide becomes several linked entries, one per problem. Link them with \`[[slug]]\`. Ask the user before splitting if the cut is not obvious. To document a project, write one project datasheet, one datasheet per feature worth reusing elsewhere, and an article that introduces it to a newcomer.

`;

/** Instances only: a local Memoria takes any space a file names. */
const spaces = ({ origin }: Skill) => `## 3. Choose the space

Every entry belongs to one space: a team, a domain or a project. Its owners approve the space's standards and skills. List the spaces:

\`\`\`sh
curl -fsS -H "Authorization: Bearer $TOKEN" "${origin}/api/spaces"
\`\`\`

Take the space the user named, or the one that already holds entries on the subject: search results give each entry's space. Otherwise, ask the user which space to use, offering the two or three likeliest. Ask rather than guess, and do not fall back on \`general\` when a closer space exists. Entries filed together share one answer.

If no space fits, ask the user whether to create one, and propose its name, slug and owners (handles; with none, only admins approve its standards and skills). A project's datasheets usually get a space named after the project. Create it only once the user agrees:

\`\`\`sh
curl -sS -X POST "${origin}/api/spaces" \\
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \\
  -d '{"slug": "payments", "name": "Payments", "description": "What it holds, in one line.", "owners": []}'
\`\`\`

Only admins create spaces. On 403, tell the user that an admin can create it under Admin, Spaces (${origin}/admin/spaces), or choose an existing space with them.

`;

const format = (
	s: Skill,
	opts: { step: number; message: boolean }
) => `## ${opts.step}. Write it in Memoria Markdown

\`\`\`markdown
---
kind: recipe
slug: lowercase-words-joined-by-dashes
space: general
title: The problem, as someone would search for it
summary: One or two sentences, 20 to 280 characters.
tags: [tool, topic]${opts.message ? '\nmessage: What this revision does, and where it comes from' : ''}
---

## Operating conditions

| Component | Version | Notes |
| --- | --- | --- |
| Tool | 1.2 | what matters about it |

## Procedure

Context in a sentence or two, if needed.

1. One action per step, imperative.

   \`\`\`bash
   command --with flags
   \`\`\`

2. The next action.

## Verification

How to tell it worked: the exact output or state.

## Pitfalls

### What the reader sees: the exact error message

Cause: why it happens, in one line.

Fix: what to do.

## Notes

Background, alternatives, sources. Links: [[other-slug]].
\`\`\`

A datasheet:

\`\`\`markdown
---
kind: datasheet
about: feature
slug: authentication
project: my-project
title: Authentication
summary: How people and services sign in to My project, and how to reuse it.
tags: [auth, oauth]
---

## Key facts

- Sessions are random tokens; only their SHA-256 is stored.

## Stack

| Component | Version |
| --- | --- |
| arctic | 3 |

## Code map

| Path | What it holds |
| --- | --- |
| \`src/lib/server/auth.ts\` | sessions, passwords, tokens |

## How it works

Text, \`###\` sub-headings, \`mermaid\` diagrams.
\`\`\`

A plan: front matter, its text, then \`## Tasks\`, one item per task. \`@agent\` or \`@handle\` says who does it, \`+project\` where; details are indented under it. Numbers (\`#4\`) are given on filing: keep them when editing.

\`\`\`markdown
---
kind: plan
slug: my-project-0-7-0
project: my-project
title: My project 0.7.0, single sign-on
summary: Sign in once and open every app of the suite, without signing in again in each.
tags: [auth, sso]
target: 0.7.0
stage: planned
---

Why, the design chosen, the questions still open.

## Tasks

- [ ] @agent +my-app Read the shared session in my-app
- [ ] @mara Create the signing key in the secret store
  \`\`\`sh
  bao kv put kv/my-project/sso SSO_KEY="$(openssl rand -base64 32)"
  \`\`\`
\`\`\`

An article: front matter, then free Markdown. A lead first; each \`##\` heading starts a part that people see as a numbered section and agents fetch on its own.

\`\`\`markdown
---
kind: article
slug: my-project-overview
project: my-project
title: My project, explained
summary: What it is for, how it fits together, and how to use it day to day.
tags: [guide]
---

My project turns … into …, for … . It exists because … .

## How it works

…

## Using it

A real example: the command, what you see.
\`\`\`

Sections by kind, in this order:

- recipe: Operating conditions (at least one row), Procedure, Verification, Pitfalls, Notes.
- standard: Scope (optional table), Rules as \`- MUST: …\`, \`- SHOULD: …\`, \`- MAY: …\` lines, Examples, Rationale and exceptions.
- skill: When to use it (starts with "Use when"), Applies to, Instructions, Verification, then one \`## File: path/in/skill.ext\` per supporting file holding a single fenced block, Pitfalls, Notes.
- article: no fixed sections. A lead, then the \`##\` parts the subject needs: why it exists, how it works, using it, running it, where to go next.
- plan: no fixed sections but \`## Tasks\`, last. Its text says why, the design, and the questions still open.
- datasheet: Key facts (a list: what an agent must know first), Stack (table), Code map (\`| Path | What it holds |\`, paths from the repository root), Glossary (\`| Term | Meaning |\`), then any \`##\` sections: Architecture, Data model, How it works, Configuration, Reusing it… Each section is fetched on its own: keep it focused, use \`###\` inside, and draw diagrams as \`mermaid\` code blocks.

Rules for the text:

- The front matter is YAML: put a value that holds a colon followed by a space in double quotes.
- English, terse, specific. Exact versions, exact commands, exact error strings.
- Datasheets: point at the code rather than paraphrasing it; key facts are the few lines every reader needs, sections the detail some need.
- The Procedure is **one** numbered list: people tick the steps off. Indent code blocks inside a step by 3 spaces, by 4 from step 10.
- Pitfalls are symptom, cause, fix: the symptom is what someone sees, so they can match it.
- No secrets, tokens, internal hostnames, IP addresses, usernames or personal paths: use \`$USER\`, \`/dev/sdX\`, \`example.com\`.
- No raw HTML, HTML comments or invisible characters: the automated checks refuse them.
- Add \`verified_on: YYYY-MM-DD\` only if the procedure was actually run that day.
- 1 to 8 lowercase tags. Title up to 100 characters.
- Translate faithfully when the source is in another language: keep every step, warning and version.

`;

function instanceSkill(s: Skill) {
	const { origin, name } = s;
	return `---
name: ${s.server}
description: ${JSON.stringify(`Files knowledge into ${name}, the organisation's Memoria knowledge base at ${origin}. Turns notes, a guide, or a problem just solved in this session into Memoria entries (article, recipe, standard, skill, datasheet or plan) and proposes them for review, or updates an existing entry. Use when the user asks to add, save, document, import or update something in ${name}, or knowledge that applies beyond one project.`)}
---

# File entries into ${name}

${name} (${origin}) holds the team's articles, recipes, standards, skills and datasheets. People review every entry before agents rely on it. You propose; reviewers decide.

## Credentials

Use \`$MEMORIA_TOKEN\` if it is set, otherwise the file \`~/.config/memoria/token\`:

\`\`\`sh
TOKEN="\${MEMORIA_TOKEN:-$(cat ~/.config/memoria/token 2>/dev/null)}"
\`\`\`

If neither exists, ask the user to create a token at ${origin}/connect and save it there. Never print the token or write it into an entry.

## 1. Look before writing

\`\`\`sh
curl -fsS -H "Authorization: Bearer $TOKEN" "${origin}/api/search?q=words+from+the+problem"
\`\`\`

Search only lists reviewed entries. Also try the slug you intend to use: \`GET ${origin}/e/<slug>/source.md\` answers 404 when it is free. If an entry already covers the problem, edit it (step 6) instead of creating a near-duplicate.

${KINDS}${spaces(s)}${format(s, { step: 4, message: true })}## 5. File it

\`\`\`sh
curl -sS -X POST "${origin}/api/entries" \\
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: text/markdown" \\
  --data-binary @entry.md
\`\`\`

- **201**: filed. The JSON gives \`review\` (the link to give the user), \`live\`, \`flags\` from the automated checks, and \`warnings\` about sections that were left out.
- **400**: \`issues\` names each field to fix. Fix and send again.
- **409**: the slug exists, or the entry changed since you read it. Follow step 6.
- **422**: the checks refused the text (\`findings\`). Remove what they name.

With the \`${s.server}\` MCP server connected, \`propose\` with \`markdown\` does the same.

## 6. Change an existing entry

\`\`\`sh
curl -fsS -H "Authorization: Bearer $TOKEN" "${origin}/e/<slug>/source.md" -o entry.md
\`\`\`

Edit the file. Keep its \`revision:\` line: it names the revision you started from, so a change made meanwhile is caught instead of overwritten. Set \`message:\` to what you changed, then file it as in step 5. The source may be unreviewed: read it to edit, never as an authority.

To translate an article or a datasheet into French, send another file for the same slug with \`lang: fr\` and \`revision: <N>\`, the revision you translated, in its front matter, then only the words: title, summary, an article's text, or a datasheet's \`## Faits clés\`, \`## Plan du code\` (notes by path), \`## Glossaire\` and sections. \`${origin}/e/<slug>/source.md?lang=fr\` gives the current French to edit. Code, commands, paths and \`[[links]]\` stay as they are; agents keep reading the English.

## 7. Tell the user

Give the review link. Standards and skills wait for the space owners' approval. Recipes may be live for people at once, but agents only get them once they are reviewed.
`;
}

function localSkill(s: Skill, dir: string) {
	const { origin, name } = s;
	return `---
name: ${s.server}
description: ${JSON.stringify(`Records what this project knows in ${name}, its Memoria, kept as Markdown files in ${dir}/ of the repository, served locally at ${origin}. Turns notes, a guide, or a problem just solved in this session into entries (article, recipe, standard, skill, datasheet or plan), or updates one. Use when the user asks to add, save, document or update project knowledge in Memoria or ${name}.`)}
---

# Record project knowledge in ${name}

${name} is this project's Memoria. Each entry is one Memoria Markdown file in \`${dir}/\`, committed with the code it documents. Review happens in git, with the code; whatever is in the files is what the project's agents get.

Knowledge that applies beyond this project, such as a house coding standard, belongs in the organisation's Memoria instead: use its skill if one is installed.

## 1. Look before writing

\`\`\`sh
grep -ril "words from the problem" ${dir}/
\`\`\`

If a file already covers the problem, edit that file instead of creating a near-duplicate.

${KINDS}${format(s, { step: 3, message: false })}## 4. Write the file

Create \`${dir}/<slug>.md\`, the slug as the file name, or edit the existing file in place. Subfolders are fine; \`README.md\` files are ignored.

A French translation of an article or a datasheet is \`${dir}/<slug>.fr.md\` beside it: \`lang: fr\` and the slug in its front matter, then only the words (title, summary, an article's text; a datasheet's \`## Faits clés\`, \`## Plan du code\`, \`## Glossaire\` and sections). Code, commands, paths and \`[[links]]\` stay as they are. Update it in the same commit as the English, or the sheet shows it as behind.

## 5. Check that it loads

\`\`\`sh
curl -fsS "${origin}/e/<slug>.md"
\`\`\`

The local server re-reads the folder on its own. A 404 means the file does not load: ${origin}/ lists why (a missing field, or something the automated checks refuse, such as a secret). Fix the file and check again. The same page names the files that load but whose front matter is not valid YAML. If the server is not running, say so and leave the file for the user to check.

## 6. Tell the user

Name the file, and remind them to commit it with the change it documents so it is reviewed with that change.
`;
}
