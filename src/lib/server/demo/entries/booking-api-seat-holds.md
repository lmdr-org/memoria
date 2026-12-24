---
kind: datasheet
about: feature
slug: booking-api-seat-holds
space: backend
project: booking-api
title: Seat holds
summary: How a seat is kept for ten minutes while its passenger pays, without selling it twice and without a job that cleans up.
tags: [typescript, postgres, concurrency]
---

## Key facts

- A hold is a row with `expires_at`. Expired holds are ignored by every query, so nothing has to delete them on time.
- The seat count is checked in the transaction that inserts the hold, with the sailing's row locked. Two passengers cannot take the last seat.
- Paying turns the hold into a booking in one statement. A payment that arrives late gets a new hold if a seat is left, and a refund if not.

## Code map

| Path                        | What it holds                                         |
| --------------------------- | ----------------------------------------------------- |
| `src/holds.ts`              | taking, renewing and turning a hold into a booking    |
| `migrations/0007_holds.sql` | the table and its index on `(sailing_id, expires_at)` |

## How it works

```mermaid
sequenceDiagram
  Passenger->>API: hold two seats
  API->>Postgres: lock the sailing, count, insert the hold
  Postgres-->>API: expires in 10 minutes
  Passenger->>API: pay
  API->>Postgres: turn the hold into a booking
```

The lock is on one sailing, so a busy Friday slows nobody on another one.

## Reusing it

Anything sold in limited numbers fits: car spaces and bicycle racks already use it, with their own `kind`.
