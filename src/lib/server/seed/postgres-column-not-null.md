---
kind: recipe
slug: postgres-column-not-null
space: general
title: Make a column NOT NULL on a large Postgres table without blocking writes
summary: SET NOT NULL reads the whole table while it blocks every query on it. Prove the column has no nulls with a check constraint first, and the last step takes milliseconds.
tags: [postgres, sql, migrations]
verified_on: 2026-12-23
---

## Operating conditions

| Component | Version | Notes |
| --- | --- | --- |
| PostgreSQL | 12 or later | verified on 17, with 2 million rows |
| Table | large or busy | on a small one, `SET NOT NULL` alone is fine |

## Procedure

The example fills `channel` in `bookings`. Run each step as its own migration.

1. Make the application write the column in every insert and update, and deploy it. Nulls stop arriving.

2. Fill the old rows in batches, each in its own transaction. Repeat until it answers `UPDATE 0`:

   ```sql
   UPDATE bookings SET channel = 'web'
   WHERE id IN (SELECT id FROM bookings WHERE channel IS NULL ORDER BY id LIMIT 5000);
   ```

3. Add the constraint without checking the existing rows. The lock is brief, and `lock_timeout` keeps it from queueing behind a long query:

   ```sql
   SET lock_timeout = '2s';
   ALTER TABLE bookings
     ADD CONSTRAINT bookings_channel_not_null CHECK (channel IS NOT NULL) NOT VALID;
   ```

4. Check the existing rows. This reads the table, while reads and writes go on:

   ```sql
   ALTER TABLE bookings VALIDATE CONSTRAINT bookings_channel_not_null;
   ```

5. Set the column, which now needs no scan, and drop the constraint:

   ```sql
   SET lock_timeout = '2s';
   ALTER TABLE bookings ALTER COLUMN channel SET NOT NULL;
   ALTER TABLE bookings DROP CONSTRAINT bookings_channel_not_null;
   ```

## Verification

`\d bookings` shows `not null` in the Nullable column of `channel`, and no check constraint is left.

## Pitfalls

### ERROR: canceling statement due to lock timeout

Cause: another transaction holds the table, often a report or a session left open.

Fix: run the statement again. If it keeps failing, find the holder with `SELECT pid, state, query FROM pg_stat_activity WHERE xact_start < now() - interval '1 minute';`.

### ERROR: check constraint "bookings_channel_not_null" of relation "bookings" is violated by some row

Cause: rows with a null are left, or something still writes nulls.

Fix: run step 2 again, then step 4. If nulls come back, step 1 missed a writer.

## Notes

A new column with a constant default needs none of this since PostgreSQL 11: `ADD COLUMN channel text NOT NULL DEFAULT 'web'` does not rewrite the table.
