---
kind: plan
slug: booking-api-2-4-0
space: backend
project: booking-api
title: Booking API 2.4.0, passengers cancel by themselves
summary: Let a passenger cancel from the website and see at once what comes back to them, instead of calling the office.
tags: [typescript, api]
target: 2.4.0
stage: active
---

The office answers forty calls a week about cancellations. The rules are simple enough for the website to apply them: they are in the key facts of [[booking-api]].

The API answers with the amount due and never pays it. Finance keeps paying overnight, so nothing changes for them.

Still open: whether a passenger can cancel one seat of a booking of three.

## Tasks

- [x] #1 2026-12-01 @tomas Agree the refund rules with finance
- [ ] #2 @agent +booking-api Add the endpoint that cancels a booking and answers with the refund due
- [ ] #3 @agent +boarding-app Show cancelled bookings greyed out in the manifest
- [ ] #4 @mara Tell the office which day the phone line stops taking cancellations
- [ ] #5 @ines +base-infra Create the finance job's read-only account
  ```sh
  createuser --no-superuser --pwprompt finance_reader
  ```
