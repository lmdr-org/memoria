---
kind: datasheet
about: project
slug: base-infra
space: infra
title: Base infrastructure
summary: The cluster, the databases and the pipeline every project is built with. A project brings a Dockerfile, the rest is here.
tags: [kubernetes, postgres, ci]
---

## Key facts

- Merging to the main branch deploys to production. There is no staging: a change that needs one goes behind a flag.
- Migrations run before the new version starts, while the old one still answers. They have to suit both: see [[postgres-migrations]].
- Database copies are taken every hour and restored to a scratch server every Monday.

## Code map

| Path         | What it holds                                        |
| ------------ | ---------------------------------------------------- |
| `pipeline/`  | the jobs each project includes                       |
| `databases/` | one file per database: size, copies, who may connect |
