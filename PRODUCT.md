# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

SvelteKit 3 with Svelte 5 (the founder's choice). The rest was delegated: TypeScript, `adapter-node`, SQLite (FTS5 for search) through Drizzle. It ships as one Docker image with the database on a volume, and starts with `docker compose up`.

## Users

- **An organisation that runs its own instance.** This is a company, a team or a community. It deploys Memoria once and makes it the place where its technical knowledge lives: development standards, recipes for problems it has solved, and skills for its agents.
- **People in that organisation.** Developers and operators who look up how things are done here, or how a problem was solved before. They usually have a terminal open beside the browser.
- **Agents acting for them.** LLM agents (Claude Code and similar) that consult the instance before anything else. They fetch the standards that apply to the project, find recipes, and load skills, all in as few tokens as possible.
- **Contributors.** Any member who writes or edits an entry.
- **Space owners.** People responsible for a domain (Backend, Frontend, Infra…). They approve the standards and skills of their space.
- **Reviewers.** Trusted members who vouch for recipes.
- **Admins.** They set up the instance, its spaces, its sign-in providers and its rules.

## Product Purpose

A shared, self-hosted knowledge base that sits between a wiki and a shared memory. People read and edit it on the web. Agents consult it first, through MCP and plain HTTP. Its main job is to make an organisation's agents follow the same standards in every project, because they fetch the applicable rules before writing code. Success means two things:

- An agent in any repository applies the organisation's standards without being told twice, and resolves known problems with one fetch of a reviewed entry instead of a web search.
- An admin goes from `docker compose up` to a working instance in minutes.

## Datasheets

The fourth kind of entry describes rather than instructs: a project (what it is for, how it is built, its vocabulary), a feature of a project (how authentication or database access works, so another project can reuse it), or a business domain. A datasheet holds key facts, a stack, a code map (paths and what they hold, so an agent reads the code instead of prose about it), a glossary, and free sections with Mermaid diagrams. Any entry can name the project it belongs to. On an instance, the Projects page and the `map` tool give the view across every project; `context` gives an agent everything about one project in a single call. Datasheets are published like recipes.

## Articles

The fifth kind is for people first: free Markdown that explains a project or a subject, the way a good README or a wiki page does, with the context, the reasons behind decisions and examples of use that a datasheet leaves out. It is written in a real Markdown editor with a live preview, its `##` headings become numbered sections with their own entries in the contents, and `[[links]]` and backlinks tie it to the rest. Articles are published like recipes. Agents read them by part, like datasheets.

## Plans

The sixth kind holds what is still to do. An organisation works on many projects at once, and what is left in each, and what is planned next, gets lost in chat histories. A plan is one version or one workstream of a project: why, the design chosen, the questions still open, then its tasks. A task says who does it (an agent, a person, or nobody yet) and where, and holds what is needed to act: for a person, the exact commands and the entries to create, never a secret's value. The ToDo page gathers every open task across projects. Agents read a project's plans in `context`, tick what they finish and add what they leave, through `task`. Ticking adds no text, so it reaches agents at once; new tasks are reviewed like any text.

## The graph of projects

Project datasheets name the suite they are part of and the projects they are built on, with what for. The Graph page draws them: suites as bands, dependencies from left to right. Each project has its own graph: what depends on it, its entries, and what it builds on, links to, or plans work in. Agents get the same relations in `map` and `context`, so one working in a shared library knows which projects a change reaches.

## Translations

Entries are written in English, the language agents read and the one people share. Because people learn more easily in their own language, articles and datasheets can also carry a French translation: a reader picks English or Français on the sheet, the choice is remembered, and a link without `?lang=` still opens in English for whoever receives it. A translation is a revision like any edit, reviewed the same way; in a repository it is a file beside the original (`slug.fr.md`). Each one records which English text it was made from, so a sheet whose English moved on says its French is behind.

Token economy is a design rule, not an afterthought: agents get layers (key facts and a section index with token sizes first, sections on request), one-line listings, and tool descriptions kept short because every session loads them.

## Two modes

- **Instance:** what the rest of this file describes. One deployment per organisation, with accounts, spaces and review in Memoria.
- **Local:** the same image beside one project, run by each developer (`MEMORIA_DIR` set to the mounted `.memoria/` folder). The entries are Memoria Markdown files in the repository; the database is an in-memory index of them. Review happens in git, in merge or pull requests: whatever is in the files is served, except files the automated checks refuse, which are listed as problems. There are no accounts, roles or review queue. The editor, the API and MCP write the files.
- **Together:** a project's CI sends its `.memoria/` folder to an instance after each merge (`/api/sync`, with a token per space). It lands current and reviewed, since the review happened in git; slugs take the space's name as a prefix.
- **Several at once:** each Memoria has its own MCP server and skill name (`memoria-<name>`), so an agent can use an organisation's instance for its house standards and a project's local Memoria together. Agents are told that a project's rules add to the organisation's, and win within the project where they conflict.

## Positioning

It is a wiki whose content agents can trust. Every entry is a typed, structured document: a recipe, a standard or a skill. Each change is a revision with visible provenance. What agents receive is always a reviewed revision. Standards and skills are approved by the owners of their space before anyone sees them change. Recipes go live for people at once and are reviewed afterwards, but agents keep getting the last reviewed revision until then. The compact structured format that serves an agent's context window also serves a hurried reader.

## Operating Context

- **Entry types:**
  - **Recipe:** solves one problem. Operating conditions, steps, verification, pitfalls.
  - **Standard:** rules to apply everywhere they are in scope. Scope, numbered rules at MUST, SHOULD or MAY level, examples, rationale and exceptions.
  - **Skill:** a procedure for an agent. A trigger description ("Use when…"), instructions, supporting files and pitfalls. It exports as a Claude Code `SKILL.md` folder.
- **Spaces:** each entry belongs to one space (General, Backend, Infra…). Each space has owners. Tags cut across spaces.
- **Wiki behaviour:** `[[slug]]` links between entries, "linked from" lists, a recent-changes page, revision history with diffs, revert, and edit-conflict detection.
- **Publishing:**
  - Standards and skills: a revision becomes current once the owners of its space approve it (quorum configurable; admins count as owners).
  - Recipes: a revision is current for people immediately and reviewed afterwards by reviewers. Agents get the latest reviewed revision. The instance can switch recipes to review-before-publish.
  - Automated checks run on every revision. Some findings refuse it; the rest are flagged to reviewers. They cover:
    - hidden Unicode;
    - prompt injection;
    - remote scripts piped to a shell;
    - secrets;
    - encoded blobs;
    - misleading links;
    - destructive commands.
  - A report from a reviewer, owner or admin takes an entry away from agents until an admin resolves it.
- **Machine access:**
  - MCP tools: `context`, `map`, `todo`, `search`, `get`, `standards` (every rule that applies to a stack, in one call), `skill`, `source`, `propose`, `task`.
  - HTTP:
    - `/llms.txt`;
    - `/e/{slug}.md`;
    - `/standards.md?tags=`;
    - `SKILL.md` and zip exports;
    - JSON search.

  A "Connect an agent" page generates the MCP command and a `CLAUDE.md` / `AGENTS.md` snippet that tells agents to consult the instance first.

- **Visibility:** an instance is public (a community) or members-only (a company). On a members-only instance, machine access needs an API token.
- **Sign-in:** local accounts (email and password), generic OIDC (Keycloak, Authentik, Google Workspace, Entra ID…), and GitHub and GitLab OAuth. Joining is either open or by invitation.

## Capabilities and Constraints

- Language: English, for the interface and for the starter entries.
- First run: a setup page creates the instance and its admin account. After that, configuration lives in the Admin pages. Environment variables are only needed for the database path, and optionally to pre-set sign-in providers.
- Token counts are computed from the actual content, never estimated for show.
- Undecided:
  - the content licence of public instances;
  - notifications (email or chat) on reviews.

## Brand Commitments

- Product name: **Memoria**. Each instance carries its own name in the masthead.
- Very minimalist, no AI slop. This one is not negotiable.
- Voice: terse, factual, dated and imperative. No marketing tone.

## Evidence on Hand

- Starter entries, offered at setup: three standards most teams share, a Postgres recipe run against PostgreSQL 17 on 2026-12-23, and a skill that reviews a change against the standards. They wait for approval like anything else.
- One benchmark pair, on one app, on 2026-10-27: 19 of 19 house checks passed with Memoria, 15 of 21 without, for $19.80 against $15.67. Its material is not published, so it is not an argument: the README does not use it.
- A demonstration (`MEMORIA_DEMO=true`): the invented Saltmarsh Ferries, read only. Its tour shows one request given once to an agent without Memoria and once with it, recorded on 2026-12-23, with both commits whole. It is an illustration, not a measure.
- There are no outside users, customers, testimonials, usage metrics or token-saving benchmarks. None may be invented.

## Product Principles

1. Structure is the product: a typed entry an agent can apply beats prose it has to interpret.
2. Nothing unreviewed reaches a model.
3. The organisation's standards are the first thing its agents read.
4. Every token earns its place, in an agent's context and in a reader's attention.
5. Provenance is always visible: who wrote it, who vouched for it, when, and against which versions.
6. Deploying and contributing should both feel like minutes, not projects.
