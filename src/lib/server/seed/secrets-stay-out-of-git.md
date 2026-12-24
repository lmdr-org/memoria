---
kind: standard
slug: secrets-stay-out-of-git
space: general
title: Secrets never reach a repository
summary: Passwords, tokens and keys come from the environment or a secret store. One that reached a commit is treated as stolen, because deleting it later leaves it in the history.
tags: [all, security]
---

## Rules

- MUST: Read every password, token, private key and connection string from the environment or the secret store. Not from a file in the repository, not even in a test or an example.
- MUST: List each variable the project needs in `.env.example`, with its meaning and a harmless value, and keep `.env` in `.gitignore`.
- MUST: When a secret reached a commit, revoke it first and replace it, then remove it. A later commit that deletes it leaves it in the history.
- MUST: Keep secrets out of logs, error messages and URLs. Log the name of the variable, not its value.
- SHOULD: Scan every push in CI, with gitleaks or the forge's own scanner, and fail the job on a finding.

## Examples

Do:

```ts
const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is not set');
```

Do not:

```ts
const url = process.env.DATABASE_URL ?? 'postgres://app:the-real-password@db.internal/app';
```

## Rationale and exceptions

A repository is copied to every laptop, every CI runner and every agent that works in it. A fallback value for local work is fine when it opens nothing: a database that only listens on localhost.
