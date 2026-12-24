---
kind: datasheet
about: feature
slug: repository-sync
project: memoria
title: Repository sync
summary: After each merge, a project's CI or a developer sends its .memoria/ folder to an instance, so the instance has every project's datasheets without writing them twice.
tags: [sync, ci]
---

## Key facts

- `POST /api/sync?space=<slug>` takes the folder as a tar archive: `tar -c -C .memoria . | curl --data-binary @- …`.
- The space's sync token may sync it, and so may an admin's own token. Either way the revisions belong to the space's system account, git-<space>; admins create sync tokens under Admin, Spaces.
- What arrives is current and reviewed at once, approved by that account: the merge or pull request was the review.
- Slugs get the space's name in front, and links between the synced entries follow: authentication becomes memoria-authentication.
- The repository's one project datasheet owns the other entries: their `project` is set to it.
- Entries the repository no longer has are reported as missing, never deleted. Any problem answers 422, so the job fails visibly. `warnings` in the answer names the files whose front matter is not valid YAML: they are applied, and the job passes.

## Code map

| Path | What it holds |
| --- | --- |
| `src/lib/server/sync.ts` | slug prefixes, link renaming, the sync itself |
| `src/lib/server/tar.ts` | reading the archive, gzip and long names included |
| `src/lib/server/entries.ts` | applySync, ensureSyncUser, recordReviewed |
| `src/routes/api/sync/` | the endpoint |
| `src/routes/admin/spaces/` | sync tokens and the CI job to copy |

## The CI job

Any CI that can run `tar` and `curl` can sync: nothing depends on the forge. Once the space's sync token exists, Admin, Spaces gives the job for GitLab CI and for GitHub Actions, with the instance's address filled in. Store the token as the masked variable or secret `MEMORIA_SYNC_TOKEN`.

GitLab CI, in `.gitlab-ci.yml`:

```yaml
memoria:sync:
  stage: deploy
  image: alpine:3.20
  rules:
    - if: $CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH
      changes: [.memoria/**/*]
  script:
    - apk add --no-cache curl
    - >
      tar -c -C .memoria . | curl -fsS --data-binary @-
      -H "Content-Type: application/x-tar"
      -H "Authorization: Bearer $MEMORIA_SYNC_TOKEN"
      "$MEMORIA_URL/api/sync?space=my-project&commit=$CI_COMMIT_SHORT_SHA&source=$CI_PROJECT_URL"
```

GitHub Actions, in `.github/workflows/memoria.yml`:

```yaml
name: memoria
on:
  push:
    paths: ['.memoria/**']
jobs:
  sync:
    if: github.ref_name == github.event.repository.default_branch
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - env:
          MEMORIA_SYNC_TOKEN: ${{ secrets.MEMORIA_SYNC_TOKEN }}
        run: >
          tar -c -C .memoria . | curl -fsS --data-binary @-
          -H "Content-Type: application/x-tar"
          -H "Authorization: Bearer $MEMORIA_SYNC_TOKEN"
          "$MEMORIA_URL/api/sync?space=my-project&commit=${GITHUB_SHA::8}&source=$GITHUB_SERVER_URL/$GITHUB_REPOSITORY"
```

## By hand

Without a CI job, anyone with a token runs `memoria-sync` in the repository (`scripts/memoria-sync.sh`; the instance serves it at `/connect/memoria-sync.sh` with its own address as the default, and Admin, Spaces gives the install command):

```sh
memoria-sync
```

It reads the space from `"space"` in `.memoria/memoria.json` (or `MEMORIA_SPACE`), and the token from `MEMORIA_SYNC_TOKEN`, else `MEMORIA_TOKEN` or `~/.config/memoria/token`. It fetches, then sends `git archive` of the default branch's `.memoria`, so nothing unreviewed lands as reviewed. In this repository, `pnpm memoria:sync` runs the same script.
