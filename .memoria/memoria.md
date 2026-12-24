---
kind: datasheet
about: project
slug: memoria
title: Memoria
summary: A self-hosted knowledge base for people and their agents. It holds standards, recipes, skills and datasheets, serves agents only reviewed content, and keeps every answer as small as possible in tokens.
tags: [sveltekit, svelte, typescript, sqlite, drizzle, docker]
---

## Key facts

- One SvelteKit 3 app in one Node process, with SQLite through Drizzle and FTS5 for search.
- Two modes from one image: an instance, with accounts and review in Memoria; or local, beside one project, where entries are Markdown files in `.memoria/` reviewed in git. With `MEMORIA_DEMO=true` the same image serves a demonstration: an invented organisation, in memory, read only.
- Agents only get reviewed revisions. Automated checks refuse hidden Unicode, HTML comments and secrets, and flag the rest to reviewers.
- Six kinds of entry: article (free Markdown for people, read by part), standard (MUST/SHOULD/MAY rules), recipe (one solved problem), skill (a SKILL.md for agents), datasheet (a project, feature or domain), plan (a project's work still to do, with tasks); see [[plans-and-graph]].
- Every agent-facing answer is compact Markdown sized in o200k_base tokens; datasheets are read section by section.
- Entries round-trip through Memoria Markdown: one file per entry, front matter then `##` sections.
- Content is written in English, which agents read. Articles and datasheets can carry a French translation for people, kept in each revision and, in git, as `slug.fr.md` beside the original; see [[translations]].
- The UI is English and follows the datasheet design system in `DESIGN.md`.
- Memoria's own datasheets are the files in `.memoria/`: edit them with the code they describe. An instance gets them from `memoria-sync`, in the space memoria, and never the other way round.

## Stack

| Component | Version | Notes |
| --- | --- | --- |
| SvelteKit | 3 | config in vite.config.ts; env vars declared in src/env.ts |
| Svelte | 5 | runes; bind every form field to $state |
| Node | 24 | adapter-node, started by server.js |
| better-sqlite3 | 13 | SQLite in WAL mode; in memory in local mode |
| Drizzle ORM | 0.45 | migrations in drizzle/ |
| valibot | 1.x | every input is validated in content.ts |
| marked | 18 | Markdown rendering |
| shiki | 4 | code highlighting, on the server |
| Mermaid | 12 | diagrams, loaded only on pages that have one |

## Code map

| Path | What it holds |
| --- | --- |
| `src/routes/` | pages and endpoints, by URL |
| `src/lib/server/entries.ts` | entries, revisions, review, search, what agents get |
| `src/lib/server/content.ts` | validation, hashing, the compact Markdown agents read |
| `src/lib/server/memoria-md.ts` | Memoria Markdown import and export |
| `src/lib/server/front-matter.ts` | what YAML refuses in a file's head, as warnings |
| `src/lib/server/article.ts` | an article as its page and the editor's preview show it |
| `src/lib/components/ArticleEditor.svelte` | the article editor: toolbar, views, live preview |
| `src/lib/markdown-editor.ts` | CodeMirror setup, formatting commands, [[link]] completion |
| `src/lib/server/lint.ts` | the automated checks |
| `src/lib/server/mcp.ts` | the MCP server |
| `src/lib/server/local/` | local mode: reading the folder, writing files |
| `src/lib/server/demo/` | the demonstration: its invented entries, the recorded pair its tour shows, what it refuses |
| `src/lib/server/seed/` | the starter entries offered at setup |
| `src/lib/server/sync.ts` | repository sync into an instance |
| `src/lib/server/lang.ts` | the language a visitor reads in |
| `src/lib/graph.ts` | the layouts of the graphs of projects |
| `src/routes/todo/`, `src/routes/graph/` | the ToDo page and the graphs |
| `src/routes/e/[slug]/translate/` | the translation editor |
| `src/routes/api/` | the HTTP API: entries, search, spaces, sync, preview |
| `scripts/memoria-sync.sh` | memoria-sync: sends a repository's `.memoria/` to an instance |
| `src/lib/server/db/schema.ts` | tables; migrations in `drizzle/` |
| `src/lib/entry.ts` | types and labels shared with the pages |
| `src/lib/styles/sheet.css` | the design system's tokens and shared styles |

## Glossary

| Term | Meaning |
| --- | --- |
| Entry | One article, standard, recipe, skill or datasheet, under a permanent slug. |
| Revision | One version of an entry: numbered, hashed, kept forever. |
| Reviewed revision | The latest revision approved by the quorum; the only one agents get. |
| Space | A group of entries with its own owners, such as Backend or a project. |
| Memoria Markdown | The one-file-per-entry format for import, export, local mode and sync. |
| Local mode | Memoria beside one project, serving its .memoria/ files; review happens in git. |
| Translation | An article or datasheet in French, for people; agents keep the English. |
| Plan | A project's work still to do: a version or workstream, its text and its numbered tasks. |

## Architecture

```mermaid
flowchart LR
  People[People, browser] --> Pages[SvelteKit pages]
  Agents[Agents] --> Machine[MCP, .md endpoints, llms.txt]
  CI[Repository CI] --> Sync["/api/sync"]
  Pages --> Entries[entries.ts]
  Machine --> Entries
  Sync --> Entries
  Entries --> Checks[lint.ts]
  Entries --> DB[(SQLite + FTS5)]
  Folder[.memoria/ files] -. local mode .-> Entries
```

Everything goes through `entries.ts`: pages, agents and sync never touch the database directly. In local mode, `local/sync.ts` re-reads the folder at most once a second and applies it to an in-memory database.

## Publishing

- Standards and skills wait for the owners of their space. Recipes and datasheets go live for people at once and are reviewed afterwards.
- A revision becomes the reviewed one when the quorum approves and nobody objects; agents keep the previous reviewed revision until then.
- An edit that started from an older revision is refused instead of overwriting.
- Revisions synced from a repository, or read from local files, are reviewed on arrival: the merge or pull request was the review.

## Operations

- The repository's CI (`.gitlab-ci.yml`) checks every push and builds the image `web:main-<epoch>-<sha>`; Flux deploys the immutable tag. Nothing in the code depends on the forge.
- The database is one file on a volume. `node cli.js backup`, in the container, copies it while it runs; `restore` puts a copy back and `reset-link` lets a locked-out account in.
- `pnpm check`, `pnpm lint` and `pnpm test` must pass before a push.
- After a merge that changes `.memoria/`, run `memoria-sync` (installed from Admin, Spaces) or `MEMORIA_URL=… pnpm memoria:sync`. It sends the folder as merged on the default branch, never local edits, with the space's sync token or an admin's token.
