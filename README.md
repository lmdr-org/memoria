# Memoria

Your team's rules, applied by every coding agent, in every repository.

Memoria is a self-hosted knowledge base that people write and review, and that agents read before they write code. An agent asks for the standards of its project's stack and gets every rule that applies, in one call. It finds how a problem was solved here before it searches the web. What it receives was always approved by a person.

It holds six kinds of entries:

- **standards**: rules every project in scope follows, as numbered MUST / SHOULD / MAY rules with examples;
- **recipes**: one solved problem each, with versions, steps, verification and pitfalls;
- **skills**: procedures for agents, exportable as Claude Code `SKILL.md` folders;
- **datasheets**: what a project, a feature or a business domain is and how it works: key facts, stack, code map, glossary and free sections, with Mermaid diagrams;
- **articles**: free Markdown written for people, like a good README or a wiki page;
- **plans**: the work still to do in a project, as tasks that agents and people tick.

It runs two ways, from the same image:

- **Instance:** one deployment for an organisation, with accounts, spaces and review in Memoria. See [Run it](#run-it).
- **Local:** beside one project, on each developer's machine. The entries are Markdown files in the repository's `.memoria/`, versioned and reviewed with the code. See [Local mode](#local-mode).

An agent can use several at once, each under its own MCP server name: the organisation's instance for its house standards, a project's local Memoria for its own knowledge.

## See it first

The image carries a demonstration: an invented ferry company, its rules and its projects, read only. Nothing is stored and there is no account to make.

```sh
docker run --rm -p 127.0.0.1:3000:3000 -e MEMORIA_DEMO=true ghcr.io/lmdr-org/memoria
```

Open http://localhost:3000/tour.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/tour-dark.png">
  <img src=".github/tour-light.png" alt="The tour of the demonstration: one request given to two agents. Without Memoria, the agent made up a refund rule. With it, it wrote the company's.">
</picture>

One request was given twice to the same agent, on the same small repository. Without Memoria it made up a refund rule, and said so. With it, it applied the company's rule and its API standards. The page shows both commits, and you can connect your own agent to it. It is one recorded pair: it shows what happens, it does not measure how often.

## Run it

You need Docker with Compose.

```sh
mkdir memoria && cd memoria
curl -fsSLO https://raw.githubusercontent.com/lmdr-org/memoria/main/docker-compose.yml
docker compose up -d
```

Then open http://localhost:3000 and answer the setup page: a name, your admin account, who reads, who joins, how changes are published. It answers on this machine only until you change the `ports` line or put a reverse proxy in front: do the setup first, because whoever opens it first becomes the admin.

It is one Node.js process and one SQLite file, for amd64 and arm64. Memoria is young: the version starts with 0, so take a backup before an update.

### From there to your first agent

1. **Approve a standard.** The setup page offers starter entries: standards for commit messages, secrets and bug fixes, a Postgres recipe, and a skill that reviews a change. They wait under **Review**. Approve the ones you want, or write your own under **Propose**. While nobody else can approve, you approve your own entries, and their sign-off says so.
2. **Connect an agent.** **Connect an agent** creates a token and gives the command for Claude Code, Codex, VS Code or Cursor.
3. **Ask it.** In a new session: _Which standards apply to a TypeScript project?_ It should call `standards` and name them.
4. **Make it a habit.** The same page gives the few lines to put in each repository's `CLAUDE.md` or `AGENTS.md`.

The library page shows what is left of these steps until an agent has read a standard. Everything else is under **Admin**:

- **Settings:** the same choices as setup;
- **Spaces:** Backend, Infra… and their owners, who approve the standards and skills of their space;
- **People:** invitation links, roles, password reset links;
- **Sign-in:** email accounts, generic OpenID Connect (Keycloak, Authentik, Google Workspace, Entra ID…), GitHub and GitLab.

### Keep it running

The data lives in the `memoria-data` volume, as one SQLite file.

```sh
docker compose exec memoria node cli.js backup             # a copy in /data/backups, while it runs
docker compose cp memoria:/data/backups ./memoria-backups  # and off the machine
docker compose exec memoria node cli.js reset-link jane    # a link to choose a new password
```

To update, take a backup, then `docker compose pull && docker compose up -d`. The database is migrated at start. To stay on a version, write it in place of `latest`: `ghcr.io/lmdr-org/memoria:0.3`.

To put a copy back:

```sh
docker compose stop memoria
docker compose run --rm memoria node cli.js restore /data/backups/memoria-20261223-180000.db
docker compose up -d
```

Behind a reverse proxy that terminates TLS, nothing else is needed: the proxy's `X-Forwarded-Proto` is honoured, and the proxy should pass the `Host` header. Accessed directly over plain HTTP, sign-in still works, because cookies are only marked secure on HTTPS.

## Local mode

The same image runs beside one project. Commit `.memoria/compose.yml` to it:

```yaml
services:
  memoria:
    image: ghcr.io/lmdr-org/memoria
    ports:
      - '127.0.0.1:4000:3000'
    environment:
      MEMORIA_DIR: /knowledge
    volumes:
      - .:/knowledge
```

Then `docker compose -f .memoria/compose.yml up -d` and open http://localhost:4000. What changes:

- **Entries are files:** one [Memoria Markdown](#memoria-markdown) file per entry, anywhere under `.memoria/` (`README.md` is ignored). An optional `.memoria/memoria.json` gives the project's `name` and `description`, and the `space` that `memoria-sync` sends it to.
- **The files are the truth.** The database is an index in memory, rebuilt at start. A `git pull`, a branch switch or an edit in the IDE shows within a second. Saving in the editor, `POST /api/entries` and the MCP `propose` tool write the file, ready to commit.
- **Review happens in git**, in merge or pull requests, with the code. There are no accounts, no review queue and no tokens: the container answers on localhost only.
- **The automated checks still run.** A file they refuse, or one that does not parse, is listed on the library page and served to nobody. One whose front matter is not valid YAML is listed too, and served.
- **History is git's:** `git log -p .memoria/`.

The container writes files as uid 1000; add `user: "UID:GID"` if yours differs. The Connect page of a local Memoria gives the `.mcp.json` to commit, so every developer's agents find it, and the skill that lets Claude Code record knowledge there.

## Environment variables

None are required. Variables can pre-configure sign-in for automated deployments; when set, they win over what Admin holds.

| Variable                                                            | Meaning                                                                                  |
| ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `DATABASE_URL`                                                      | SQLite file. `/data/memoria.db` in the image.                                            |
| `OIDC_ISSUER`, `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET`, `OIDC_LABEL` | OpenID Connect. Redirect URI: `https://<host>/login/oidc/callback`.                      |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`                          | GitHub OAuth app. Callback: `https://<host>/login/github/callback`.                      |
| `GITLAB_URL`, `GITLAB_CLIENT_ID`, `GITLAB_CLIENT_SECRET`            | GitLab application, `read_user` scope. Callback: `https://<host>/login/gitlab/callback`. |
| `MEMORIA_ADMINS`                                                    | `provider:handle` list made admins when they sign in, e.g. `oidc:jane`.                  |
| `MEMORIA_DIR`                                                       | Local mode: the folder of entry files. Accounts and review are then left to git.         |
| `MEMORIA_DEMO`                                                      | `true` serves the demonstration: in memory, read only, no accounts.                      |
| `MEMORIA_IMAGE`                                                     | The image name shown in the local-mode instructions. Set at build time by CI.            |

## How content is published

- **Standards and skills** wait for approval from the owners of their space, or from admins. Agents in every project read them, so nothing changes before someone responsible signs off.
- **Recipes** are live for people at once, like a wiki, and reviewed afterwards by reviewers, owners or admins, who can revert them. An instance can make them wait for review instead.
- **Agents** only ever get the latest reviewed revision of an entry.
- Nobody approves their own work as long as someone else can. An author alone in being able to approve may do so, and an admin can allow it for good (Admin → Publishing). The sign-off and the provenance agents read then mark it. One objection holds a revision.
- An edit started from an older revision is refused instead of overwriting someone's change.
- Automated checks run on every revision (`src/lib/server/lint.ts`).
  - Invisible Unicode, HTML comments and secrets refuse it.
  - Prompt-injection phrasing, scripts piped to a shell, look-alike characters in code, encoded blobs, misleading links and destructive commands are flagged to reviewers.
- A report from someone who could approve an entry takes it away from agents until an admin resolves it.

## Connect agents

The **Connect an agent** page generates:

- the MCP command or configuration for Claude Code, Codex, VS Code, Cursor and others, with a token for members-only instances, and a way to check it;
- a `CLAUDE.md` / `AGENTS.md` snippet that sends agents to the standards for the project's stack before they write code;
- the command that installs every reviewed skill into `.claude/skills`;
- the command that installs the `memoria` skill, which lets Claude Code turn notes, a guide or a solved problem into entries and propose them with your token.

| Endpoint                                                       | Returns                                                                                                                                  |
| -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /mcp`                                                    | Stateless MCP over Streamable HTTP. Tools: `context`, `map`, `todo`, `standards`, `search`, `get`, `skill`, `source`, `propose`, `task`. |
| `GET /context.md?project=<slug>`, `/map.md?q=`                 | A project in one fetch; every project and feature in one line each.                                                                      |
| `GET /todo.md?project=&who=`                                   | The open tasks of every plan, one line each.                                                                                             |
| `GET /standards.md?tags=a,b`                                   | Every reviewed standard for those tags, plus those tagged `all`, as rules only.                                                          |
| `GET /llms.txt`, `/llms-full.txt`                              | Index of reviewed entries by type; the full text.                                                                                        |
| `GET /e/{slug}.md`                                             | One entry as compact Markdown; datasheets and articles `?section=a,b`; `?full=1` for everything.                                         |
| `GET /e/{slug}/SKILL.md`, `/e/{slug}/skill.zip`, `/skills.zip` | Skills, ready to install.                                                                                                                |
| `GET /okf.zip`                                                 | Every reviewed entry, as an [Open Knowledge Format](#take-your-knowledge-elsewhere) bundle.                                              |
| `GET /api/search?q=&kind=`, `/api/entries/{slug}`              | JSON.                                                                                                                                    |
| `GET /e/{slug}/source.md`                                      | The entry as Memoria Markdown, to edit; its front matter names the revision. May be unreviewed.                                          |
| `POST /api/entries`                                            | Files one entry sent as Memoria Markdown (`text/markdown`, or JSON `{ markdown, message }`).                                             |

## Plans and the ToDo

A plan holds the work still to do in a project, one plan per version (`target: 0.7.0`) or per workstream. Its text says why and how, and what is still open; its tasks are numbered (`#4` keeps its number when tasks move), say who does them (`@agent`, a person's handle, or nobody yet) and where (`+project`), and carry their details: the commands a person runs, the entries to create.

- **ToDo** gathers the open tasks of every active and planned plan, by project, filtered by who and by project. A person's own tasks read in vermilion.
- **Ticking is instant.** A revision that only ticks or unticks tasks of the reviewed text adds no text, so agents get it at once, even while a newer text waits for review. New tasks are text, and are reviewed like any other.
- **Agents keep them current.** `context` lists a project's plans and the open tasks of its active ones; `todo` lists every open task; `task` ticks, unticks and adds. The server's instructions ask agents to tick what they finish and to file what they leave undone, a person's gestures with the exact commands and never a secret's value.

## The graph of projects

A project datasheet says which suite it is part of (`part_of:`) and which projects it is built on (`## Uses`, a table: Project | What for). **Graph** draws every project from them: one band per suite, and columns from what nothing builds on, at the left, to what everything builds on, at the right. A project's own graph puts what depends on it on the left, the project and its entries in the middle, and on the right what it builds on, what its entries link to and the projects its plans reach. `map` and `context` give agents the same relations in a line.

## Datasheets and the map of projects

A project datasheet says what a project is for, how it is built and where its code lives; a feature datasheet does the same for one capability, such as authentication or database access, and names its project. The **Projects** page lays every project out with its features, so a team can see what exists before building it again.

They are written for agents' context windows:

- `context` (MCP) or `/context.md?project=<slug>` returns, in one call, the project's key facts, stack, code map, glossary and section index, its features, recipes and skills in one line each, and the rules of the standards for its stack.
- A datasheet's sections come as an index with their size in tokens, fetched one by one: `get` with `section`, or `/e/<slug>.md?section=architecture`.
- `map` or `/map.md?q=<capability>` lists projects and features, one line each, to find where something was already built.

## Sync a repository into an instance

A project that keeps its knowledge in `.memoria/` (local mode) can send it to an instance after each merge, so the instance shows every project:

1. Under **Admin, Spaces**, create the project's space, then its sync token. It belongs to a system account, `git-<space>`, that can only sync that space. An admin's own token can sync any space too; the revisions still belong to `git-<space>`.
2. Either run `memoria-sync` in the repository by hand (Admin, Spaces gives the install command; it reads the space from `"space"` in `.memoria/memoria.json`), or store the token in the repository's CI as the masked variable or secret `MEMORIA_SYNC_TOKEN`, and add the job the page gives for GitLab CI or GitHub Actions. Any CI that runs `tar` and `curl` works; the job sends the folder after each merge to the default branch:

   ```sh
   tar -c -C .memoria . | curl -fsS --data-binary @- \
     -H "Content-Type: application/x-tar" -H "Authorization: Bearer $MEMORIA_SYNC_TOKEN" \
     "$MEMORIA_URL/api/sync?space=my-project&commit=<commit>&source=<repository URL>"
   ```

What arrives is current and reviewed at once: the merge or pull request was the review. Slugs get the space's name in front (`authentication` becomes `my-project-authentication`), links between the synced entries follow, and the repository's project datasheet owns the rest. Files the checks refuse are reported and the answer is 422, so the job fails; entries the repository dropped are reported, never deleted. A front matter that is not valid YAML is a warning in the answer: the file is applied, but GitHub, GitLab and editors cannot read its head.

## Articles

An article is the human side of the wiki: a project's introduction, how a team deploys, why a decision was taken. It is free Markdown after its front matter: a lead, then a `##` heading per part. On its page each part is a numbered section listed in the contents, with the pages that link to it in the aside. Agents read an article like a datasheet: the lead and an index of parts with their size in tokens, then only the parts they ask for.

The editor is CodeMirror with a toolbar (sections, emphasis, links, lists, code, tables, Mermaid diagrams), `Ctrl+B`, `Ctrl+I` and `Ctrl+K`, and `[[` completion over every entry. Its preview is rendered by the server exactly as the page will be, side by side on a wide screen. Without JavaScript it is a plain textarea.

## Translations

Articles and datasheets can be read in French as well as in English. A translated sheet offers **English** and **Français** under its title; the choice is kept in a cookie, so the next sheets and the library's titles follow it, while a link without `?lang=` still opens in English for whoever receives it. **Translate** in an entry's Contribute block opens a form that lines every field up with the English, pre-filled until it is written over; what is left as the English is not stored, so it keeps following the original. A translation is a revision of its entry like any other edit, reviewed the same way, and agents keep reading the English.

In a repository a translation is its own file beside the original, `slug.fr.md`, with `lang: fr` and the original's slug in its front matter, then only the words (French headings for a datasheet's fields: `## Faits clés`, `## Plan du code`, `## Glossaire`). Each translation records the hash of the English it was made from: when the English changes and the French does not, the sheet says the French is behind and from which revision. Agents file one through `POST /api/entries` with `lang: fr` and `revision: N`, the revision they translated. A sync never drops a translation written on the instance that the repository does not have.

## Memoria Markdown

One entry is one Markdown file:

```markdown
---
kind: standard
slug: http-errors
space: backend
title: Errors are problem documents
summary: Every error of our APIs has the same shape, so clients test one field.
tags: [api, typescript]
---

## Rules

- MUST: Answer every error as `application/problem+json`, with `type`, `title` and `status`.
- SHOULD: Keep `type` stable: clients test it, never the title.
```

After the front matter comes a `##` section per field, named as on the sheet:

- **standard:** `## Rules`, with `- MUST: …`, `- SHOULD: …` and `- MAY: …` lines;
- **recipe:** `## Procedure`, then `## Pitfalls` with `### symptom`, `Cause:` and `Fix:`;
- **skill:** `## Instructions`, and `## File: path` for each supporting file;
- **article:** no fields, the rest of the file is its text;
- **plan:** its text, then `## Tasks`, one `- [ ] #4 @who +project text` item per task, details indented under it.

The front matter also takes `verified_on`, `message`, and `revision` when editing. The **How it works** page of any instance has the full template. People import it from the propose and edit pages; agents send it to `POST /api/entries` or the MCP `propose` tool. An edit whose `revision` is no longer current is refused. The starter entries in `src/lib/server/seed/` are written in it, and the parser is `src/lib/server/memoria-md.ts`.

On a members-only instance, send `Authorization: Bearer <token>`. Members create tokens under Settings or on the Connect page.

`GET /api/spaces` lists the spaces an entry can be filed into; admins create one with `POST /api/spaces` and `{ "slug", "name", "description", "owners" }`. The filing skill uses them to ask which space fits, and whether to create one.

## Take your knowledge elsewhere

`GET /okf.zip` returns everything agents may read as a bundle in the [Open Knowledge Format](https://github.com/open-knowledge-format/open-knowledge-format), v0.3: a folder per space, a Markdown file with YAML front matter per entry, and relative links between them. Tools that read OKF, Git forges and Markdown editors open it as it is.

```sh
curl -fsSL -H "Authorization: Bearer $MEMORIA_TOKEN" "$MEMORIA_URL/okf.zip" -o okf.zip
unzip okf.zip -d knowledge
```

It carries who approved each entry and when, under their handle. What OKF has no field for, such as an entry's project or a plan's stage, is kept under `x-memoria-` keys. French translations come along as Memoria Markdown files, which OKF tools skip. The history of revisions stays in Memoria.

It is an export only: Memoria does not read OKF, and entries are written in Memoria Markdown.

## Develop

```sh
pnpm install
echo "DEV_LOGIN=true" > .env   # lets the dev server sign you in as any handle
pnpm dev
```

```sh
pnpm check        # svelte-check
pnpm test         # vitest: validation, checks, Markdown, Memoria Markdown, exports, zip, starter entries, approval
pnpm db:generate  # after editing src/lib/server/db/schema.ts
```

What Memoria is for is in `PRODUCT.md`, how it looks and why in `DESIGN.md`. [CONTRIBUTING.md](CONTRIBUTING.md) says how to propose a change, [SECURITY.md](SECURITY.md) how to report a vulnerability in private.

To run your own build of the image: `docker build -t memoria .`, then `image: memoria` in `docker-compose.yml`.

Memoria documents itself in `.memoria/`: an overview article, a project datasheet and one per feature, edited with the code they describe and reviewed in the same merge or pull request. After a merge that changes them, send them to an instance:

```sh
MEMORIA_URL=https://memoria.example.com MEMORIA_SYNC_TOKEN=… pnpm memoria:sync
```

The script sends `.memoria/` as merged on the default branch, never local edits, into the space `memoria`. The token is that space's sync token, from Admin, Spaces.

## Code from other projects

The build lists every package its pages use, with its licence, at `/_app/licenses.md`. One is not under a permissive licence: [elkjs](https://github.com/kieler/elkjs), which Mermaid uses to lay out diagrams, is under the EPL-2.0, and its source is at that address.

## Licence

Memoria is under the [MIT licence](LICENSE).

The entries that ship with it are yours to copy without credit, under [CC0](LICENSES/CC0-1.0.txt): the starter entries in `src/lib/server/seed/`, and the demonstration's entries and recorded commits in `src/lib/server/demo/`.
