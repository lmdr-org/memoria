---
kind: standard
slug: http-api-conventions
space: backend
title: Our HTTP APIs answer the same way
summary: One shape for errors, amounts and dates in every API, so that a client written for one service can read them all.
tags: [api, http]
message: Say how to answer a client that calls too often. Found while the boarding app replayed 4,000 scans at once.
---

## Rules

- MUST: Answer every error as `application/problem+json` (RFC 9457) with `type`, `title` and `status`. The `type` is a stable path such as `/problems/sailing-departed`: clients test it, never the title.
- MUST: Write an amount as an integer in the minor unit with its currency, `{ "amount": 1250, "currency": "GBP" }`. Never as a decimal number.
- MUST: Accept an `Idempotency-Key` header on every POST that moves money or seats, and give the first answer again when the key comes back.
- MUST: Write instants in RFC 3339 and UTC, `2026-05-02T09:30:00Z`.
- MUST: Name an action as a noun under its resource, `POST /bookings/{id}/cancellation`. `DELETE` is only for what really disappears.
- MUST: Answer 429 with a `Retry-After` in seconds when a client calls too often. The apps wait that long before they try again.
- SHOULD: Page lists with a cursor, not with page numbers.

## Examples

```http
HTTP/1.1 409 Conflict
Content-Type: application/problem+json

{ "type": "/problems/sailing-departed", "title": "The sailing has left", "status": 409 }
```

## Rationale and exceptions

The boarding app replays requests after hours without a network. Without the key, a replay would refund twice.
