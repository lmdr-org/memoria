---
kind: datasheet
about: project
slug: boarding-app
space: crew
part_of: ferry-platform
title: Boarding app
summary: What the crew holds at the gangway. It scans tickets with no network and settles with the booking API once the boat is back at a pier.
tags: [typescript, svelte, pwa, offline]
---

## Key facts

- It downloads the manifest thirty minutes before departure. From then on it never needs the network.
- A ticket scanned twice is let aboard and flagged. Turning away a passenger who paid is worse than letting one through.
- Scans are kept on the phone until the API has acknowledged them, then for thirty days.

## Stack

| Component | Version | Notes                             |
| --------- | ------- | --------------------------------- |
| SvelteKit | 3       | static, installed as a PWA        |
| idb       | 8       | manifests and scans, in IndexedDB |

## Uses

| Project     | What for                           |
| ----------- | ---------------------------------- |
| booking-api | manifests, and the scans sent back |

## Code map

| Path                  | What it holds                                      |
| --------------------- | -------------------------------------------------- |
| `src/lib/manifest.ts` | the download, and what to do when it is incomplete |
| `src/lib/outbox.ts`   | scans waiting for a network                        |
