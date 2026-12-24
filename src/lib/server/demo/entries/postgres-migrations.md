---
kind: standard
slug: postgres-migrations
space: backend
title: A migration suits the version before it and the version after
summary: Migrations run while the old version still answers. Add first, remove later, and never hold a lock on a busy table.
tags: [postgres, sql, migrations]
---

## Rules

- MUST: Keep the old version working after the migration. Add a column in one release, stop using the old one in the next, and drop it in a third.
- MUST: Start with `SET lock_timeout = '2s'`, so that a migration gives up rather than blocks every query behind it.
- MUST: Create indexes with `CREATE INDEX CONCURRENTLY`, outside a transaction.
- MUST: Move data in batches, in a job of its own, not in the migration.
- SHOULD: Follow [[postgres-column-not-null]] to add NOT NULL to a table that is in use.

## Rationale and exceptions

When a migration gives up on its timeout, [[postgres-lock-timeout]] says what holds the table.

A table that did not exist in the last release can be created, filled and indexed in one step.
