---
kind: datasheet
about: feature
slug: review-and-checks
project: memoria
title: Review and automated checks
summary: How a revision becomes what agents read, and the checks that keep poisoned text out of an agent's context.
tags: [review, security, lint]
---

## Key facts

- Agents get an entry's reviewed revision only; until one exists, they get nothing from it.
- Standards and skills are approved by the owners of their space or admins; recipes and datasheets by reviewers, owners or admins.
- One objection holds a revision. An author approves their own work only while nobody else can, or when an admin allows it; it is shown as "(author)".
- Refused outright: invisible Unicode, HTML comments, secrets. Flagged to reviewers: instructions aimed at a model, remote scripts piped to a shell, look-alike characters in code, encoded blobs, misleading or shortened links, destructive commands.
- A report from someone who could approve an entry takes it away from agents until an admin settles it.

## Code map

| Path | What it holds |
| --- | --- |
| `src/lib/server/lint.ts` | every check, and reveal() for diffs |
| `src/lib/server/entries.ts` | propose, reviewRevision, complete, revert, reportEntry |
| `src/routes/r/[id]/` | the review page: diff, findings, Approve and Object |

## States

```mermaid
stateDiagram-v2
  [*] --> Pending: standard or skill proposed
  [*] --> Live: recipe or datasheet saved
  Pending --> Reviewed: quorum approves
  Live --> Reviewed: quorum approves
  Live --> Reverted: reverted
  Pending --> Rejected: rejected
  Reviewed --> Superseded: a newer revision is reviewed
```
