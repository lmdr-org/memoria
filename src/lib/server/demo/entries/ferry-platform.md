---
kind: datasheet
about: project
slug: ferry-platform
space: general
title: The ferry platform
summary: Everything that sells a Saltmarsh crossing and gets its passengers aboard. Six piers, four boats, one booking database that every other project reads.
tags: [ferry]
---

## Key facts

- One database holds every booking: `booking-api` owns it, and nothing else writes to it.
- The boats have no reliable network. What runs aboard works offline and catches up at the pier.
- A crossing is called a sailing. A sailing that is cancelled keeps its bookings until each one is moved or refunded.

## Glossary

| Term     | Meaning                                                    |
| -------- | ---------------------------------------------------------- |
| Sailing  | one crossing, on one boat, at one time                     |
| Hold     | a seat kept for ten minutes while its passenger pays       |
| Manifest | the list of who is expected aboard; it is a legal document |
