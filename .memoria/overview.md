---
kind: article
slug: overview
project: memoria
title: Memoria, explained
summary: What Memoria is for, how people and agents use it day to day, and how a team's knowledge moves from a solved problem to every agent's context.
tags: [memoria, knowledge-base, agents]
---

Memoria is a self-hosted knowledge base for a team and for the coding agents that work beside it. It holds what the team knows (its rules, its solved problems, its projects) in a form people can browse like a wiki and agents can read in a few hundred tokens. Its promise is simple: every agent, in every project, starts from what the team already decided, instead of rediscovering it.

## Why it exists

Coding agents forget. Each session starts blank: it does not know that the team commits with Conventional Commits, that the cluster deploys through Flux image tags, or that the authentication module of one project was built to be reused in the next. People forget too, more slowly. A README helps inside one repository, a `CLAUDE.md` helps one agent in one repository, but neither travels across twenty projects.

Memoria puts that knowledge in one place, reviewed, and serves it to agents through MCP and plain HTTP. Two concerns shape everything:

- **Trust.** Text an agent reads becomes part of its instructions. So agents only ever get revisions a person approved, and automated checks refuse hidden characters, HTML comments and secrets before anyone reviews them.
- **Tokens.** Context windows are finite and shared with the code. Every answer is compact Markdown, sized in tokens, and long entries come in layers: the essentials first, the rest on request.

## What it holds

Entries come in five kinds, each answering a different question:

| Kind | Answers | Example |
| --- | --- | --- |
| Article | What is this about, and why? | This page |
| Standard | How must we do this? | Commit messages follow Conventional Commits |
| Recipe | How did we solve this? | Grow a Proxmox VM disk without reinstalling |
| Skill | How should an agent do this? | Scaffold a SvelteKit and Tauri app |
| Datasheet | What is this project or feature made of? | [[memoria]], [[agent-access]] |

Entries live in spaces, one per team, domain or project, and each space has owners who approve its standards and skills. Entries link to each other with `[[slug]]`; a link to a page that does not exist yet shows in vermilion and offers to write it, as in any wiki.

Articles and datasheets can also be read in French: a translated sheet offers English and Français under its title, and the choice is remembered. Agents always read the English.

## How agents use it

An agent connected to Memoria reads its instructions at the start of every session, then works in three moves:

1. **`context`** with the project's slug returns, in one call, the project datasheet's key facts, stack and code map, one line per feature and article, and the rules of every standard that applies to the project's stack. It replaces exploring the repository to find out how it is organised.
2. **`map`** lists every project and feature in one line each, or the datasheets that match a capability, so an agent about to build something checks whether another project already has it.
3. **`get`** with `section` fetches only the part of a datasheet or article the task needs. The index tells the agent what each part costs before it asks.

When an agent solves something worth keeping, the filing skill turns it into an entry and proposes it. It asks which space to use rather than guessing. The proposal waits for review like any other.

## How people use it

People read it like a wiki: the library lists every entry, the Projects page shows each project with its articles and features, and every entry has its history, its diff and the pages that link to it. Writing happens in the browser. Articles have a Markdown editor with a toolbar, `[[` completion and a live preview rendered exactly as the page will be; the other kinds have structured forms.

Review is one click. Articles, recipes and datasheets go live for people at once and are reviewed afterwards; standards and skills wait for an owner of their space. A reviewer sees the diff and the automated checks' findings, then approves or objects.

## Where knowledge lives

A project's knowledge can live in two places, and Memoria works with both:

- **In the instance**, written in the editor or proposed by agents, reviewed in Memoria.
- **In the repository**, as Memoria Markdown files in `.memoria/`, reviewed in the merge or pull request with the code they describe. That is how this project documents itself. [[local-mode]] serves such a folder beside the code, and `memoria-sync` sends it to an instance after a merge, as described in [[repository-sync]].

Pick one reference per space: when the repository is the reference, the instance's copy is overwritten at each sync.

## Running it

One container image runs both modes. An instance needs a volume for its SQLite file and a first visit to `/setup`; sign-in works with email accounts, OpenID Connect, GitHub or GitLab. A project's local Memoria is a compose file in `.memoria/` and needs no account at all.

To connect an agent, open Connect an agent on the instance: it gives the MCP command, the filing skill and a token. For Claude Code:

```sh
claude mcp add --transport http --scope user memoria-acme https://memoria.example.com/mcp \
  --header "Authorization: Bearer $(cat ~/.config/memoria/token)"
```

## Going further

- [[memoria]]: how the code is organised, its stack and its data flow.
- [[agent-access]]: the MCP tools and how answers stay small.
- [[review-and-checks]]: what a revision goes through before an agent reads it.
- [[repository-sync]] and [[local-mode]]: knowledge kept in git.
