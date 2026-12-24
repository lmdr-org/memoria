---
kind: datasheet
lang: fr
slug: repository-sync
title: Synchronisation des dépôts
summary: Après chaque fusion, la CI d'un projet ou un développeur envoie son dossier .memoria/ à une instance, si bien que l'instance a les datasheets de chaque projet sans qu'on les écrive deux fois.
---

## Faits clés

- `POST /api/sync?space=<slug>` prend le dossier sous forme d'archive tar : `tar -c -C .memoria . | curl --data-binary @- …`.
- Le token de sync de l'espace peut le synchroniser, tout comme le token personnel d'un admin. Dans les deux cas, les révisions appartiennent au compte système de l'espace, git-<space> ; les admins créent les tokens de sync dans Admin, Spaces.
- Ce qui arrive devient aussitôt la révision courante et relue, approuvée par ce compte : la merge ou pull request a servi de relecture.
- Les slugs reçoivent le nom de l'espace en préfixe, et les liens entre les entrées synchronisées suivent : authentication devient memoria-authentication.
- L'unique datasheet de projet du dépôt possède les autres entrées : leur `project` pointe vers elle.
- Les entrées que le dépôt n'a plus sont signalées comme manquantes, jamais supprimées. Tout problème répond 422, pour que le job échoue de façon visible. `warnings`, dans la réponse, nomme les fichiers dont l'en-tête n'est pas du YAML valide : ils sont appliqués, et le job passe.

## Plan du code

| Chemin | Contenu |
| --- | --- |
| `src/lib/server/sync.ts` | préfixes de slug, renommage des liens, la synchronisation elle-même |
| `src/lib/server/tar.ts` | lecture de l'archive, gzip et noms longs compris |
| `src/lib/server/entries.ts` | applySync, ensureSyncUser, recordReviewed |
| `src/routes/api/sync/` | l'endpoint |
| `src/routes/admin/spaces/` | les tokens de sync et le job CI à copier |

## Le job CI

Toute CI capable de lancer `tar` et `curl` peut synchroniser : rien ne dépend de la forge. Une fois le token de sync de l'espace créé, Admin, Spaces donne le job pour GitLab CI et pour GitHub Actions, avec l'adresse de l'instance déjà remplie. Rangez le token dans la variable masquée ou le secret `MEMORIA_SYNC_TOKEN`.

GitLab CI, dans `.gitlab-ci.yml` :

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

GitHub Actions, dans `.github/workflows/memoria.yml` :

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

## À la main

Sans job CI, toute personne qui a un token lance `memoria-sync` dans le dépôt (`scripts/memoria-sync.sh` ; l'instance le sert sur `/connect/memoria-sync.sh` avec sa propre adresse par défaut, et Admin, Spaces donne la commande d'installation) :

```sh
memoria-sync
```

Il lit l'espace dans `"space"` de `.memoria/memoria.json` (ou dans `MEMORIA_SPACE`), et le token dans `MEMORIA_SYNC_TOKEN`, sinon dans `MEMORIA_TOKEN` ou `~/.config/memoria/token`. Il fait un fetch, puis envoie le `git archive` du `.memoria` de la branche par défaut : rien de non relu n'arrive comme relu. Dans ce dépôt, `pnpm memoria:sync` lance le même script.
