---
kind: datasheet
lang: fr
slug: plans-and-graph
title: Les plans, le ToDo et le graphe des projets
summary: Comment le travail qui reste dans un projet est gardé en plans aux tâches numérotées que les agents cochent et ajoutent, pourquoi une case cochée arrive aux agents sans relecture, et comment les relations des datasheets de projet dessinent le graphe des projets.
---

## Faits clés

- Un plan est la sixième sorte d'entrée : une version (`target`) ou un chantier d'un projet, un état (active, planned, done, dropped), un texte libre lu par parties comme un article, puis ses tâches.
- Une tâche a un numéro qui la suit (`#4`), une ligne de texte, qui la fait (`agent`, l'identifiant d'une personne ou personne), le projet où elle se fait quand ce n'est pas celui du plan, et des détails en Markdown : les commandes qu'une personne lance, jamais la valeur d'un secret.
- Une révision qui ne fait que cocher ou décocher des tâches du texte courant devient courante tout de suite, et relue tout de suite quand ce texte l'était ; ses relecteurs sont ceux du texte qu'elle coche. Les nouvelles tâches sont du texte et attendent une relecture.
- Quand les gens lisent un texte plus récent que les agents, une case cochée est aussi enregistrée sur le texte relu, comme une révision relue qui n'est jamais courante, pour qu'aucun agent ne refasse la tâche.
- `context` liste les plans ouverts d'un projet et les tâches ouvertes de ses plans actifs, y compris celles que les plans d'autres projets lui confient ; `todo` liste les tâches ouvertes partout ; `task` coche, décoche et ajoute. Les instructions du serveur demandent aux agents de tenir les plans à jour.
- Cocher une tâche ne compte pas pour devenir relecteur : seules les révisions approuvées comptent.
- Une datasheet de projet nomme sa suite avec `part_of:` et les projets sur lesquels il repose sous `## Uses`. La synchronisation renomme les deux, comme les `[[liens]]`, quand ils pointent dans le même dossier.
- Le graphe est mis en page sur le serveur, jamais par simulation : une bande par suite, et une colonne par profondeur, de ce sur quoi rien ne repose (à gauche) à ce sur quoi tout repose (à droite). Les mêmes données donnent toujours le même dessin.

## Plan du code

| Chemin | Contenu |
| --- | --- |
| `src/lib/server/entries.ts` | changeTasks, recordTicks, listPlans, todoMarkdown, projectsGraph, projectGraph |
| `src/lib/server/content.ts` | le schéma des plans, numberTasks, onlyTicks, planMarkdown |
| `src/lib/server/memoria-md.ts` | les plans et les relations en Memoria Markdown : parseTasks, taskMarkdown |
| `src/lib/server/taskAction.ts` | l'action de formulaire qui coche ou ajoute une tâche, partagée par la page d'un plan et le ToDo |
| `src/lib/components/TaskList.svelte` | une liste de tâches avec leurs cases |
| `src/lib/graph.ts` | layoutProjects et layoutProject |
| `src/lib/components/Graph.svelte` | le dessin SVG, voisins mis en évidence |
| `src/routes/todo/`, `src/routes/todo.md/` | la page ToDo et son jumeau HTTP |
| `src/routes/graph/` | le graphe de tous les projets, et d'un seul |

## Le fichier d'un plan

```markdown
---
kind: plan
slug: my-project-0-7-0
project: my-project
title: My project 0.7.0, single sign-on
summary: Sign in once and open every app of the suite.
tags: [auth]
target: 0.7.0
stage: planned
---

Why, the design, the open questions.

## Tasks

- [ ] #1 @mara Decide where the session lives
- [x] #2 2026-11-17 @agent +my-app Write the hand-off format
  Details, indented under the task.
```

Le numéro, le jour où elle a été cochée, `@qui` et `+projet` sont facultatifs, dans cet ordre. Une tâche sans numéro prend le suivant du plus haut.

## La mise en page du graphe

- Un projet dont d'autres font partie est dessiné comme leur bande, pas comme un nœud. Les bandes sont rangées par taille ; les projets sans suite partagent la dernière.
- Colonne = une de plus que la colonne la plus lointaine des projets qui l'utilisent, donc chaque lien va vers la droite ; un cycle est coupé là où on le trouve.
- Dans une case, les projets sont rangés par la ligne moyenne de leurs voisins des autres colonnes, six passes de sens alterné, en partant de l'ordre alphabétique.
- Un projet nommé dans `## Uses` sans datasheet a quand même son nœud, en italique.
- Le graphe d'un projet a trois colonnes : ce qui dépend de lui ou en fait partie ; le projet et ses entrées par sorte ; ce sur quoi il repose, ce vers quoi ses entrées pointent et les projets où ses plans ont du travail. Un plan qui atteint un projet de gauche est dessiné vers la gauche.
