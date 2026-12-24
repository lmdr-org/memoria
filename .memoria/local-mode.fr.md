---
kind: datasheet
lang: fr
slug: local-mode
title: Mode local
summary: Memoria à côté d'un projet, sur la machine de chaque développeur, qui sert les fichiers Markdown du dossier .memoria/ du dépôt. La relecture se fait dans git ; la base de données n'est qu'un index.
---

## Faits clés

- Activé par `MEMORIA_DIR`, le dossier monté. La base de données vit alors en mémoire, quoi que dise DATABASE_URL.
- Le dossier est relu au plus une fois par seconde, à la requête suivante, quand la taille ou la date de modification d'un fichier a changé.
- Un fichier que le parseur rejette, ou que les vérifications refusent, est listé sur la page de la bibliothèque et n'est servi à personne.
- Un en-tête qui n'est pas du YAML valide est signalé aussi, et servi quand même : Memoria le lit, mais pas GitHub, GitLab ni les éditeurs.
- L'enregistrement dans l'éditeur, `POST /api/entries` et `propose` en MCP écrivent le fichier de façon atomique ; l'index le relit.
- Pas de comptes : chaque requête est celle de l'utilisateur local. Les pages de connexion, d'admin et de relecture redirigent vers l'accueil.
- Le conteneur ne répond que sur 127.0.0.1 et écrit les fichiers en tant qu'uid 1000.

## Plan du code

| Chemin | Contenu |
| --- | --- |
| `src/lib/server/local/mode.ts` | LOCAL, le dossier, memoria.json |
| `src/lib/server/local/scan.ts` | lister et vérifier les fichiers, sans la base de données |
| `src/lib/server/local/sync.ts` | appliquer le dossier à l'index, écrire les fichiers |
| `src/hooks.server.ts` | la relecture à chaque requête et les redirections |

## Le parcours d'une modification

```mermaid
sequenceDiagram
  participant Dev as Développeur ou agent
  participant File as .memoria/x.md
  participant Index as Index en mémoire
  Dev->>File: modification, git pull ou enregistrement dans l'éditeur
  Index->>File: requête suivante : stat de chaque fichier
  File-->>Index: modifié : lecture, vérification, enregistrement comme relu
  Index-->>Dev: servi aux agents aussitôt
```

## Le réutiliser

Commitez `.memoria/compose.yml` (voir Connect an agent sur n'importe quelle instance), lancez `docker compose -f .memoria/compose.yml up -d`, et commitez le `.mcp.json` que donne la page Connect locale.
