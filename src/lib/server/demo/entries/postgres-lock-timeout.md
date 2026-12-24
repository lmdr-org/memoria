---
kind: recipe
slug: postgres-lock-timeout
space: backend
title: 'A migration fails with “canceling statement due to lock timeout”'
summary: Something still holds the table. Find which session, decide whether it may end, and run the migration again.
tags: [postgres, sql, migrations]
verified_on: 2026-12-23
---

## Operating conditions

| Component  | Version | Notes                               |
| ---------- | ------- | ----------------------------------- |
| PostgreSQL | 17      | `pg_blocking_pids` exists since 9.6 |

## Procedure

The timeout did its work: without it, every query on the table would have queued behind the migration. Nothing was changed, so there is no hurry.

1. List the sessions that hold a lock on the table, the oldest transaction first:

   ```sql
   SELECT a.pid, a.application_name, a.state, l.mode,
          now() - a.xact_start AS open_for, left(a.query, 60) AS last_query
   FROM pg_locks l JOIN pg_stat_activity a USING (pid)
   WHERE l.relation = 'bookings'::regclass AND l.granted AND a.pid <> pg_backend_pid()
   ORDER BY a.xact_start;
   ```

2. Read `state`. `active` is a query at work: wait for it, or run the migration at a quieter hour. `idle in transaction` is a transaction someone opened and left: ask them to close it.

3. If nobody answers and the session does nothing, end it. Its transaction is rolled back:

   ```sql
   SELECT pg_terminate_backend(103);
   ```

4. Run the migration again, with its `lock_timeout`.

## Verification

The first query returns no row, and the migration ends without an error.

## Pitfalls

### The list is empty, and the migration still fails

Cause: the lock is held for less time than it takes to look, by queries that follow one another.

Fix: ask while the migration waits, from a second session: `SELECT pid, pg_blocking_pids(pid) FROM pg_stat_activity WHERE cardinality(pg_blocking_pids(pid)) > 0;`

### The same console comes back every week

Cause: a client that opens a transaction by itself and never commits.

Fix: Set `idle_in_transaction_session_timeout` for its role, so that Postgres ends such sessions.

## Notes

Why migrations carry a timeout: [[postgres-migrations]].
