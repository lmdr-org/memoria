---
kind: datasheet
lang: fr
slug: memoria
title: Memoria
summary: Une base de connaissances auto-hébergée pour les gens et leurs agents. Elle contient des standards, des recettes, des skills et des datasheets, ne sert aux agents que du contenu relu, et garde chaque réponse aussi petite que possible en tokens.
---

## Faits clés

- Une seule app SvelteKit 3 dans un seul processus Node, avec SQLite via Drizzle et FTS5 pour la recherche.
- Deux modes à partir d'une seule image : une instance, avec des comptes et la relecture dans Memoria ; ou le mode local, à côté d'un projet, où les entrées sont des fichiers Markdown dans `.memoria/` relus dans git. Avec `MEMORIA_DEMO=true`, la même image sert une démonstration : une organisation inventée, en mémoire, en lecture seule.
- Les agents ne reçoivent que des révisions relues. Des vérifications automatiques refusent l'Unicode caché, les commentaires HTML et les secrets, et signalent le reste aux relecteurs.
- Six sortes d'entrées : article (Markdown libre pour les gens, lu par parties), standard (règles MUST/SHOULD/MAY), recette (un problème résolu), skill (un SKILL.md pour les agents), datasheet (un projet, une fonctionnalité ou un domaine), plan (le travail qui reste dans un projet, avec ses tâches) ; voir [[plans-and-graph]].
- Chaque réponse destinée aux agents est un Markdown compact mesuré en tokens o200k_base ; les datasheets se lisent section par section.
- Les entrées font l'aller-retour par Memoria Markdown : un fichier par entrée, le front matter puis des sections `##`.
- Le contenu est écrit en anglais, que lisent les agents. Les articles et les datasheets peuvent porter une traduction française pour les gens, gardée dans chaque révision et, dans git, sous forme de `slug.fr.md` à côté de l'original ; voir [[translations]].
- L'interface est en anglais et suit le design system « datasheet » de `DESIGN.md`.
- Les datasheets de Memoria elle-même sont les fichiers de `.memoria/` : modifiez-les avec le code qu'elles décrivent. Une instance les reçoit de `memoria-sync`, dans l'espace memoria, et jamais dans l'autre sens.

## Plan du code

| Chemin | Contenu |
| --- | --- |
| `src/routes/` | pages et endpoints, par URL |
| `src/lib/server/entries.ts` | entrées, révisions, relecture, recherche, ce que reçoivent les agents |
| `src/lib/server/content.ts` | validation, hachage, le Markdown compact que lisent les agents |
| `src/lib/server/memoria-md.ts` | import et export en Memoria Markdown |
| `src/lib/server/front-matter.ts` | ce que YAML refuse dans l'en-tête d'un fichier, en avertissements |
| `src/lib/server/article.ts` | un article tel que le montrent sa page et l'aperçu de l'éditeur |
| `src/lib/components/ArticleEditor.svelte` | l'éditeur d'articles : barre d'outils, vues, aperçu en direct |
| `src/lib/markdown-editor.ts` | configuration de CodeMirror, commandes de mise en forme, complétion des [[link]] |
| `src/lib/server/lint.ts` | les vérifications automatiques |
| `src/lib/server/mcp.ts` | le serveur MCP |
| `src/lib/server/local/` | le mode local : lecture du dossier, écriture des fichiers |
| `src/lib/server/demo/` | la démonstration : ses entrées inventées, les deux essais enregistrés que montre sa visite, ce qu'elle refuse |
| `src/lib/server/seed/` | les entrées de départ proposées à l'installation |
| `src/lib/server/sync.ts` | la synchronisation d'un dépôt vers une instance |
| `src/lib/server/lang.ts` | la langue dans laquelle lit un visiteur |
| `src/lib/graph.ts` | la mise en page des graphes de projets |
| `src/routes/todo/`, `src/routes/graph/` | la page ToDo et les graphes |
| `src/routes/e/[slug]/translate/` | l'éditeur de traductions |
| `src/routes/api/` | l'API HTTP : entrées, recherche, espaces, sync, aperçu |
| `scripts/memoria-sync.sh` | memoria-sync : envoie le `.memoria/` d'un dépôt à une instance |
| `src/lib/server/db/schema.ts` | tables ; migrations dans `drizzle/` |
| `src/lib/entry.ts` | types et libellés partagés avec les pages |
| `src/lib/styles/sheet.css` | les tokens du design system et les styles partagés |

## Glossaire

| Terme | Sens |
| --- | --- |
| Entrée | Un article, un standard, une recette, un skill ou une datasheet, sous un slug permanent. |
| Révision | Une version d'une entrée : numérotée, hachée, gardée pour toujours. |
| Révision relue | La dernière révision approuvée par le quorum ; la seule que reçoivent les agents. |
| Espace | Un groupe d'entrées avec ses propres responsables, comme Backend ou un projet. |
| Memoria Markdown | Le format à un fichier par entrée pour l'import, l'export, le mode local et la sync. |
| Mode local | Memoria à côté d'un projet, qui sert ses fichiers .memoria/ ; la relecture se fait dans git. |
| Traduction | Un article ou une datasheet en français, pour les gens ; les agents gardent l'anglais. |

## Architecture

```mermaid
flowchart LR
  People[Les gens, navigateur] --> Pages[Pages SvelteKit]
  Agents[Agents] --> Machine[MCP, endpoints .md, llms.txt]
  CI[CI du dépôt] --> Sync["/api/sync"]
  Pages --> Entries[entries.ts]
  Machine --> Entries
  Sync --> Entries
  Entries --> Checks[lint.ts]
  Entries --> DB[(SQLite + FTS5)]
  Folder[fichiers .memoria/] -. mode local .-> Entries
```

Tout passe par `entries.ts` : les pages, les agents et la sync ne touchent jamais directement la base de données. En mode local, `local/sync.ts` relit le dossier au plus une fois par seconde et l'applique à une base en mémoire.

## Publication

- Les standards et les skills attendent les responsables de leur espace. Les recettes et les datasheets sont en ligne pour les gens tout de suite et relues ensuite.
- Une révision devient la révision relue quand le quorum l'approuve et que personne n'objecte ; d'ici là, les agents gardent la révision relue précédente.
- Une modification partie d'une révision plus ancienne est refusée au lieu d'écraser.
- Les révisions synchronisées depuis un dépôt, ou lues dans des fichiers locaux, sont relues dès leur arrivée : la merge ou pull request a servi de relecture.

## Exploitation

- La CI du dépôt (`.gitlab-ci.yml`) vérifie chaque push et construit l'image `web:main-<epoch>-<sha>` ; Flux déploie le tag immuable. Rien dans le code ne dépend de la forge.
- La base de données est un fichier sur un volume. `node cli.js backup`, dans le conteneur, la copie pendant qu'elle tourne ; `restore` remet une copie en place et `reset-link` fait rentrer un compte enfermé dehors.
- `pnpm check`, `pnpm lint` et `pnpm test` doivent passer avant un push.
- Après une fusion qui modifie `.memoria/`, lancez `memoria-sync` (installé depuis Admin, Spaces) ou `MEMORIA_URL=… pnpm memoria:sync`. Il envoie le dossier tel que fusionné sur la branche par défaut, jamais les modifications locales, avec le token de sync de l'espace ou celui d'un admin.
