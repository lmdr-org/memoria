---
kind: datasheet
about: project
slug: departure-boards
space: infra
part_of: ferry-platform
title: Departure boards
summary: The screens on the six piers. Each is a small computer behind a mobile router, reached through one tunnel and nothing else.
tags: [linux, wireguard, typescript]
---

## Key facts

- A board with no network shows its last timetable with the hour it dates from, never an empty screen.
- The router gives no public address. The board opens a WireGuard tunnel to the cluster and accepts one port back.
- Boards update at 03:00, one pier at a time.

## Uses

| Project     | What for                             |
| ----------- | ------------------------------------ |
| booking-api | sailings and how full they are       |
| base-infra  | the tunnel's public end, and updates |

## Code map

| Path         | What it holds                        |
| ------------ | ------------------------------------ |
| `board/`     | the page shown on the screen         |
| `provision/` | what turns a blank card into a board |
