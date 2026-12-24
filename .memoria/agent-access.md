---
kind: datasheet
about: feature
slug: agent-access
project: memoria
title: Agent access
summary: How agents read Memoria with as few tokens as possible, through MCP or plain HTTP, and how the answers are layered so they fetch only what the task needs.
tags: [mcp, llm, tokens]
---

## Key facts

- MCP over stateless Streamable HTTP at `/mcp`: one JSON-RPC message per POST, no sessions.
- Tools: context, map, todo, standards, search, get, skill, source, propose, task. Their descriptions are short, because every agent loads them at every start.
- `context` returns a project's datasheet, what it is made of and what uses it, its plans and open tasks, its features and the standards for its stack in one call; it replaces four or five calls.
- Datasheets come in layers: key facts, stack, code map and a section index with token counts; sections are fetched by id.
- Only reviewed revisions are served; the provenance line names the revision, reviewers and hash.
- The server's instructions ask agents to propose a fix when an entry proved wrong or incomplete, so what one agent had to find out reaches the next once reviewed.
- Every reading tool has a plain HTTP twin: /context.md, /map.md, /todo.md, /standards.md, /e/{slug}.md, /llms.txt.
- `/okf.zip` gives every reviewed entry as an Open Knowledge Format v0.3 bundle, for tools other than Memoria. It is an export only: Memoria does not read OKF.
- Agents file entries in Memoria Markdown with `POST /api/entries` or `propose`. `GET /api/spaces` lists the spaces so the filing skill can ask the user which one fits; admins create one with `POST /api/spaces`.

## Code map

| Path | What it holds |
| --- | --- |
| `src/lib/server/mcp.ts` | tool definitions and handlers |
| `src/lib/server/content.ts` | toMarkdown, datasheet layers, standard digests |
| `src/lib/server/entries.ts` | contextMarkdown, mapMarkdown, standardsFor |
| `src/lib/server/machine.ts` | agent instructions, llms.txt |
| `src/routes/context.md/` | the HTTP twin of `context` |
| `src/lib/server/agent-skill.ts` | the filing skill served at /connect/SKILL.md |
| `src/lib/server/okf.ts` | the Open Knowledge Format bundle served at /okf.zip |
| `src/routes/api/` | entries, search, spaces |

## Token budget

- The default datasheet answer stops at the key facts and the section index; `?full=1` or `full` returns everything.
- A glossary under 150 tokens comes inline; a longer one becomes a section.
- `map` gives one line per project and feature, with the first sentence of each summary.
- `context` without a project lists only the project slugs and titles: about 400 tokens for 39 projects, where the map takes 9,700. An agent that calls it to find its project does not get the map twice.
- Sizes are counted with gpt-tokenizer's o200k_base on the exact text an agent receives, so the index tells an agent what a section costs before it asks.

## Several Memoria at once

Each Memoria names its MCP server and skill `memoria-<name>`. An agent can connect an organisation's instance for its house standards and a project's local Memoria together; the instructions say that a project's rules add to the organisation's and win within the project when they conflict.
