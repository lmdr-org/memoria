---
kind: datasheet
about: project
slug: booking-api
space: backend
part_of: ferry-platform
title: Booking API
summary: The service that sells seats, keeps the bookings and answers for refunds. Every other project of the ferry platform calls it.
tags: [typescript, api, postgres]
---

## Key facts

- A booking is never deleted. Cancelling sets its status to `cancelled` and `cancelledAt`, because the manifest must show who was expected aboard.
- Refund on cancellation: the full fare until 24 hours before departure, half the fare until departure, nothing after.
- A half is rounded down to the penny, in the company's favour. The accounts are reconciled on that rule.
- The API never pays a refund itself. It answers with the amount due, and finance pays overnight.
- Sailing times are stored in UTC and shown in the pier's time zone by the apps.

## Stack

| Component  | Version | Notes                                            |
| ---------- | ------- | ------------------------------------------------ |
| Node.js    | 24      | runs the TypeScript files directly               |
| TypeScript | 6       | strict                                           |
| PostgreSQL | 17      | the store in the repository's tests is in memory |

## Uses

| Project    | What for                                   |
| ---------- | ------------------------------------------ |
| money-kit  | amounts, rounding and currencies           |
| base-infra | its cluster, its database and its pipeline |

## Code map

| Path              | What it holds                                |
| ----------------- | -------------------------------------------- |
| `src/server.ts`   | the HTTP routes, one function per route      |
| `src/bookings.ts` | the bookings and the sailings they belong to |
| `test/`           | one file per route, run with node --test     |

## Architecture

```mermaid
flowchart LR
  web[Website] --> api[Booking API]
  app[Boarding app] --> api
  boards[Departure boards] --> api
  api --> db[(Postgres)]
  api --> fin[Finance, overnight]
```

A route checks its input, calls a function of `src/bookings.ts` and turns the result into an answer. Rules about money and time live in the functions, so they can be tested without HTTP.

## Configuration

`DATABASE_URL` and `PORT`. Everything else has a default in `src/config.ts`, listed in `.env.example`.
