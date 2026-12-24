---
kind: article
lang: fr
slug: overview
title: Memoria, expliqué
summary: À quoi sert Memoria, comment les gens et les agents s'en servent au quotidien, et comment le savoir d'une équipe passe d'un problème résolu au contexte de chaque agent.
---

Memoria est une base de connaissances auto-hébergée pour une équipe et pour les agents de code qui travaillent à ses côtés. Elle contient ce que l'équipe sait (ses règles, ses problèmes résolus, ses projets) sous une forme que les gens parcourent comme un wiki et que les agents lisent en quelques centaines de tokens. Sa promesse est simple : chaque agent, dans chaque projet, part de ce que l'équipe a déjà décidé au lieu de le redécouvrir.

## Pourquoi elle existe

Les agents de code oublient. Chaque session part de zéro : l'agent ne sait pas que l'équipe écrit ses commits en Conventional Commits, que le cluster se déploie par les tags d'image de Flux, ni que le module d'authentification d'un projet a été conçu pour être réutilisé dans le suivant. Les gens oublient aussi, plus lentement. Un README aide dans un dépôt, un `CLAUDE.md` aide un agent dans un dépôt, mais aucun des deux ne voyage à travers vingt projets.

Memoria rassemble ce savoir en un seul endroit, relu, et le sert aux agents par MCP et en simple HTTP. Deux préoccupations façonnent tout :

- **La confiance.** Un texte que lit un agent devient une partie de ses instructions. Les agents ne reçoivent donc que des révisions qu'une personne a approuvées, et des vérifications automatiques refusent les caractères cachés, les commentaires HTML et les secrets avant que quiconque relise.
- **Les tokens.** Les fenêtres de contexte sont limitées et partagées avec le code. Chaque réponse est un Markdown compact, mesuré en tokens, et les entrées longues viennent par couches : l'essentiel d'abord, le reste sur demande.

## Ce qu'elle contient

Les entrées sont de cinq sortes, chacune répondant à une question différente :

| Sorte | Répond à | Exemple |
| --- | --- | --- |
| Article | De quoi s'agit-il, et pourquoi ? | Cette page |
| Standard | Comment devons-nous faire ? | Les messages de commit suivent Conventional Commits |
| Recette | Comment avons-nous résolu ça ? | Agrandir le disque d'une VM Proxmox sans la réinstaller |
| Skill | Comment un agent doit-il faire ? | Créer une app SvelteKit et Tauri |
| Datasheet | De quoi ce projet ou cette fonctionnalité est-il fait ? | [[memoria]], [[agent-access]] |

Les entrées vivent dans des espaces, un par équipe, domaine ou projet, et chaque espace a des responsables qui approuvent ses standards et ses skills. Les entrées se lient entre elles avec `[[slug]]` ; un lien vers une page qui n'existe pas encore s'affiche en vermillon et propose de l'écrire, comme dans tout wiki.

Les articles et les datasheets peuvent aussi se lire en français : chaque fiche traduite propose English et Français sous son titre, et le choix est retenu. Les agents, eux, lisent toujours l'anglais.

## Comment les agents s'en servent

Un agent connecté à Memoria lit ses instructions au début de chaque session, puis travaille en trois temps :

1. **`context`** avec le slug du projet renvoie, en un appel, les faits clés, la stack et le plan du code de la datasheet du projet, une ligne par fonctionnalité et par article, et les règles de chaque standard qui s'applique à la stack du projet. Il remplace l'exploration du dépôt pour comprendre comment il est organisé.
2. **`map`** liste chaque projet et chaque fonctionnalité en une ligne, ou les datasheets qui correspondent à une capacité : un agent sur le point de construire quelque chose vérifie si un autre projet l'a déjà.
3. **`get`** avec `section` ne récupère que la partie d'une datasheet ou d'un article dont la tâche a besoin. L'index dit à l'agent ce que coûte chaque partie avant qu'il la demande.

Quand un agent résout quelque chose qui mérite d'être gardé, le skill de dépôt en fait une entrée et la propose. Il demande quel espace utiliser plutôt que de deviner. La proposition attend sa relecture comme toute autre.

## Comment les gens s'en servent

Les gens la lisent comme un wiki : la bibliothèque liste chaque entrée, la page Projects montre chaque projet avec ses articles et ses fonctionnalités, et chaque entrée a son historique, son diff et les pages qui pointent vers elle. On écrit dans le navigateur. Les articles ont un éditeur Markdown avec une barre d'outils, la complétion de `[[` et un aperçu en direct rendu exactement comme la page le sera ; les autres sortes ont des formulaires structurés.

La relecture tient en un clic. Les articles, les recettes et les datasheets sont en ligne pour les gens tout de suite et relus ensuite ; les standards et les skills attendent un responsable de leur espace. Le relecteur voit le diff et ce qu'ont relevé les vérifications automatiques, puis approuve ou objecte.

## Où vit le savoir

Le savoir d'un projet peut vivre à deux endroits, et Memoria travaille avec les deux :

- **Dans l'instance**, écrit dans l'éditeur ou proposé par des agents, relu dans Memoria.
- **Dans le dépôt**, sous forme de fichiers Memoria Markdown dans `.memoria/`, relus dans la merge ou pull request avec le code qu'ils décrivent. C'est ainsi que ce projet se documente lui-même. [[local-mode]] sert un tel dossier à côté du code, et `memoria-sync` l'envoie à une instance après une fusion, comme décrit dans [[repository-sync]].

Choisissez une référence par espace : quand le dépôt est la référence, la copie de l'instance est écrasée à chaque synchronisation.

## La faire tourner

Une seule image de conteneur fait tourner les deux modes. Une instance a besoin d'un volume pour son fichier SQLite et d'une première visite sur `/setup` ; la connexion fonctionne avec des comptes e-mail, OpenID Connect, GitHub ou GitLab. La Memoria locale d'un projet est un fichier compose dans `.memoria/` et ne demande aucun compte.

Pour connecter un agent, ouvrez Connect an agent sur l'instance : vous y trouvez la commande MCP, le skill de dépôt et un token. Pour Claude Code :

```sh
claude mcp add --transport http --scope user memoria-acme https://memoria.example.com/mcp \
  --header "Authorization: Bearer $(cat ~/.config/memoria/token)"
```

## Pour aller plus loin

- [[memoria]] : comment le code est organisé, sa stack et son flux de données.
- [[agent-access]] : les outils MCP et comment les réponses restent petites.
- [[review-and-checks]] : ce que traverse une révision avant qu'un agent la lise.
- [[repository-sync]] et [[local-mode]] : le savoir gardé dans git.
