---
kind: datasheet
about: project
slug: money-kit
space: backend
title: money-kit
summary: The small library that holds amounts. It knows about pence, rounding and currencies, so that no project writes its own.
tags: [typescript, library]
---

## Key facts

- An amount is an integer in the currency's minor unit, with the currency beside it. There is no way to build one from a decimal number.
- `share(amount, 1, 2)` rounds down. Use it for refunds: finance reconciles on that rule.
- It has no dependency, and runs in the browser as well as on the server.

## Code map

| Path            | What it holds                                           |
| --------------- | ------------------------------------------------------- |
| `src/amount.ts` | the type, and arithmetic that refuses to mix currencies |
| `src/share.ts`  | parts of an amount, and their rounding                  |
