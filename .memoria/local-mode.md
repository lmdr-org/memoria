---
kind: datasheet
about: feature
slug: local-mode
project: memoria
title: Local mode
summary: Memoria beside one project, on each developer's machine, serving the Markdown files of the repository's .memoria/ folder. Review happens in git; the database is only an index.
tags: [local, git, docker]
---

## Key facts

- Turned on by `MEMORIA_DIR`, the mounted folder. The database then lives in memory, whatever DATABASE_URL says.
- The folder is re-read at most once a second, on the next request, when any file's size or modification time changed.
- A file that does not parse, or that the checks refuse, is listed on the library page and served to nobody.
- A front matter that is not valid YAML is listed too, and served all the same: Memoria reads it, but GitHub, GitLab and editors do not.
- Saving in the editor, `POST /api/entries` and MCP `propose` write the file atomically; the index re-reads it.
- No accounts: every request is the local user. Login, admin and review pages redirect home.
- The container answers on 127.0.0.1 only and writes files as uid 1000.

## Code map

| Path | What it holds |
| --- | --- |
| `src/lib/server/local/mode.ts` | LOCAL, the folder, memoria.json |
| `src/lib/server/local/scan.ts` | listing and checking the files, without the database |
| `src/lib/server/local/sync.ts` | applying the folder to the index, writing files |
| `src/hooks.server.ts` | the per-request re-read and the redirects |

## How a change flows

```mermaid
sequenceDiagram
  participant Dev as Developer or agent
  participant File as .memoria/x.md
  participant Index as In-memory index
  Dev->>File: edit, git pull, or save in the editor
  Index->>File: next request: stat every file
  File-->>Index: changed: parse, check, record as reviewed
  Index-->>Dev: served to agents at once
```

## Reusing it

Commit `.memoria/compose.yml` (see Connect an agent on any instance), run `docker compose -f .memoria/compose.yml up -d`, and commit the `.mcp.json` that the local Connect page gives.
