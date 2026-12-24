---
kind: datasheet
lang: fr
slug: review-and-checks
title: Relecture et vérifications automatiques
summary: Comment une révision devient ce que lisent les agents, et les vérifications qui gardent le texte empoisonné hors du contexte d'un agent.
---

## Faits clés

- Les agents ne reçoivent que la révision relue d'une entrée ; tant qu'il n'y en a pas, ils n'en reçoivent rien.
- Les standards et les skills sont approuvés par les responsables de leur espace ou par les admins ; les recettes et les datasheets par les relecteurs, les responsables ou les admins.
- Une seule objection bloque une révision. Un auteur n'approuve son propre travail que tant que personne d'autre ne le peut, ou si un admin l'autorise ; cela s'affiche « (author) ».
- Refusés d'emblée : l'Unicode invisible, les commentaires HTML, les secrets. Signalés aux relecteurs : les instructions adressées à un modèle, les scripts distants envoyés dans un shell, les caractères sosies dans le code, les blobs encodés, les liens trompeurs ou raccourcis, les commandes destructrices.
- Un signalement de quelqu'un qui pourrait approuver une entrée la retire aux agents jusqu'à ce qu'un admin tranche.

## Plan du code

| Chemin | Contenu |
| --- | --- |
| `src/lib/server/lint.ts` | toutes les vérifications, et reveal() pour les diffs |
| `src/lib/server/entries.ts` | propose, reviewRevision, complete, revert, reportEntry |
| `src/routes/r/[id]/` | la page de relecture : diff, constats, Approve et Object |

## États

```mermaid
stateDiagram-v2
  [*] --> Pending: standard ou skill proposé
  [*] --> Live: recette ou datasheet enregistrée
  Pending --> Reviewed: le quorum approuve
  Live --> Reviewed: le quorum approuve
  Live --> Reverted: annulée
  Pending --> Rejected: rejetée
  Reviewed --> Superseded: une révision plus récente est relue
```
