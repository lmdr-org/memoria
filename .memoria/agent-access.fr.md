---
kind: datasheet
lang: fr
slug: agent-access
title: Accès des agents
summary: Comment les agents lisent Memoria avec le moins de tokens possible, par MCP ou en simple HTTP, et comment les réponses sont découpées en couches pour qu'ils ne récupèrent que ce dont la tâche a besoin.
---

## Faits clés

- MCP en Streamable HTTP sans état sur `/mcp` : un message JSON-RPC par POST, pas de session.
- Outils : context, map, todo, standards, search, get, skill, source, propose, task. Leurs descriptions sont courtes, car chaque agent les charge à chaque démarrage.
- `context` renvoie en un appel la datasheet d'un projet, ce qui le compose et ce qui l'utilise, ses plans et ses tâches ouvertes, ses fonctionnalités et les standards de sa stack ; il remplace quatre ou cinq appels.
- Les datasheets se lisent par couches : faits clés, stack, plan du code et un index des sections avec leur taille en tokens ; les sections se récupèrent par identifiant.
- Seules les révisions relues sont servies ; la ligne de provenance donne la révision, les relecteurs et le hash.
- Les instructions du serveur demandent aux agents de proposer une correction quand une entrée s'est révélée fausse ou incomplète : ce qu'un agent a dû découvrir parvient au suivant, une fois relu.
- Chaque outil de lecture a son jumeau en simple HTTP : /context.md, /map.md, /todo.md, /standards.md, /e/{slug}.md, /llms.txt.
- `/okf.zip` donne toutes les entrées relues dans un bundle Open Knowledge Format v0.3, pour d'autres outils que Memoria. C'est un export seul : Memoria ne lit pas l'OKF.
- Les agents déposent des entrées en Memoria Markdown avec `POST /api/entries` ou `propose`. `GET /api/spaces` liste les espaces pour que le skill de dépôt demande à l'utilisateur lequel convient ; les admins en créent un avec `POST /api/spaces`.

## Plan du code

| Chemin | Contenu |
| --- | --- |
| `src/lib/server/mcp.ts` | définitions et traitement des outils |
| `src/lib/server/content.ts` | toMarkdown, couches des datasheets, résumés des standards |
| `src/lib/server/entries.ts` | contextMarkdown, mapMarkdown, standardsFor |
| `src/lib/server/machine.ts` | instructions pour les agents, llms.txt |
| `src/routes/context.md/` | le jumeau HTTP de `context` |
| `src/lib/server/agent-skill.ts` | le skill de dépôt servi sur /connect/SKILL.md |
| `src/lib/server/okf.ts` | le bundle Open Knowledge Format servi sur /okf.zip |
| `src/routes/api/` | entrées, recherche, espaces |

## Budget de tokens

- La réponse par défaut pour une datasheet s'arrête aux faits clés et à l'index des sections ; `?full=1` ou `full` renvoie tout.
- Un glossaire de moins de 150 tokens vient en ligne ; au-delà, il devient une section.
- `map` donne une ligne par projet et par fonctionnalité, avec la première phrase de chaque résumé.
- `context` sans projet ne liste que les slugs et les titres des projets : environ 400 tokens pour 39 projets, contre 9 700 pour la carte. Un agent qui l'appelle pour trouver son projet ne reçoit pas la carte deux fois.
- Les tailles sont comptées avec l'encodage o200k_base de gpt-tokenizer sur le texte exact que reçoit l'agent : l'index lui dit ce que coûte une section avant qu'il la demande.

## Plusieurs Memoria à la fois

Chaque Memoria nomme son serveur MCP et son skill `memoria-<nom>`. Un agent peut connecter à la fois l'instance d'une organisation, pour ses standards maison, et la Memoria locale d'un projet ; les instructions disent que les règles d'un projet s'ajoutent à celles de l'organisation et l'emportent dans le projet en cas de conflit.
