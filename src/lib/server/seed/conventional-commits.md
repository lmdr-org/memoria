---
kind: standard
slug: conventional-commits
space: general
title: Commit messages follow Conventional Commits
summary: Every commit subject says what kind of change it is and what it does, so changelogs and version numbers can be derived from history, by people and by agents alike.
tags: [all, git]
---

## Scope

| Component | Version | Notes |
| --- | --- | --- |
| Git | 2.x | every repository |

## Rules

- MUST: Write the subject as `type(scope): summary`, with `type` one of feat, fix, docs, refactor, test, chore, ci, build or perf.
- MUST: Keep the subject under 72 characters, in the imperative mood, without a trailing period.
- MUST: Mark a breaking change with `!` after the type, or with a `BREAKING CHANGE:` footer that says what breaks.
- SHOULD: Explain why in the body, wrapped at 72 characters, whenever the reason is not obvious from the diff.
- SHOULD: Reference the issue in a footer, such as `Refs: #123`.
- MAY: Leave out the scope when the change spans the whole repository.

## Examples

Do:

```text
fix(auth): refresh the session before it expires

Sessions expired mid-review when a reviewer kept a revision open
for more than 30 days. Refresh them once they are half-way through.

Refs: #214
```

Do not:

```text
Fixed stuff.
```

## Rationale and exceptions

Release tooling (semantic-release, release-please, git-cliff) reads these subjects to pick the next version and write the changelog. Agents that write commits get this standard through `standards` like everyone else, so their history reads the same as the team's.
