---
kind: datasheet
lang: fr
slug: translations
title: Traductions
summary: Comment les articles et les datasheets portent une version française pour les gens, gardée avec chaque révision et, dans git, à côté de l'original, et comment une fiche sait que son français a pris du retard sur l'anglais.
---

## Faits clés

- Les entrées sont écrites en anglais ; les agents ne lisent jamais que l'anglais. Une traduction est pour les gens.
- Seuls les articles et les datasheets sont traduits. Les mots changent ; la stack, les chemins du plan du code, les tags et le projet restent ceux de l'original.
- Une révision contient ses traductions (`revision.translations`, du JSON par langue). Enregistrer une traduction crée une nouvelle révision, relue comme toute modification.
- Chaque traduction enregistre `source`, le hash de l'anglais dont elle est issue. Quand l'anglais change et pas le français, la fiche dit que le français est en retard, et depuis quelle révision.
- Une modification qui ne touche pas une traduction la reprend de la révision dont elle est partie. Une sync garde les traductions que le dépôt n'a pas.
- Dans git, une traduction est un `slug.fr.md` à côté de l'original : `lang: fr` et le slug de l'original dans le front matter, des titres français pour les champs d'une datasheet.
- La langue du lecteur vient de `?lang=`, puis d'un cookie `lang`, sinon c'est l'anglais : un lien partagé s'ouvre en anglais.
- Une traduction a droit à un quart de place de plus que son original dans chaque limite de longueur : le français est plus long.

## Plan du code

| Chemin | Contenu |
| --- | --- |
| `src/lib/entry.ts` | Translation, applyTranslation, les mots de la fiche dans chaque langue |
| `src/lib/server/content.ts` | parseTranslations, originalHash, settleTranslations |
| `src/lib/server/memoria-md.ts` | titres français, serializeTranslation, translationInput |
| `src/lib/server/local/scan.ts` | associe slug.fr.md à son original |
| `src/lib/server/importing.ts` | fileTranslation, pour l'API et le MCP |
| `src/lib/server/lang.ts` | readingLang : la langue dans laquelle lit un visiteur |
| `src/routes/e/[slug]/translate/` | l'éditeur de traductions |
| `src/lib/components/TranslationForm.svelte` | chaque champ aligné sur son anglais |

## Glossaire

| Terme | Sens |
| --- | --- |
| Original | Le texte anglais d'une révision : ce que lisent les agents et ce que traduit une traduction. |
| Source | Le hash de l'original à partir duquel une traduction a été faite. |
| En retard | Une traduction dont la source n'est pas le hash de l'original actuel. |

## D'où vient la source

- **L'éditeur** la fixe à la révision que le traducteur avait sous les yeux : enregistrer une traduction la marque à jour.
- **L'API** (`POST /api/entries` avec `lang: fr`) la fixe d'après `revision: N` dans le front matter, la révision traduite ; sans lui, la traduction est réputée suivre le texte actuel.
- **Une sync ou un dossier local** ne donne pas de source : une traduction dont les mots ont changé est réputée suivre l'anglais envoyé avec elle, et une traduction dont les mots n'ont pas changé garde la source qu'elle avait. Un commit qui ne change que l'anglais laisse donc le français en retard.

Les champs que le traducteur laisse en anglais ne sont pas stockés : les gens y lisent l'original, et ses changements, jusqu'à ce que quelqu'un les traduise.

## Lecture

`applyTranslation` pose les mots français sur l'original ; tout ce qui manque à la traduction retombe sur l'anglais. Une note du plan du code est appariée par son chemin. Les listes de titres (la bibliothèque, Projects, les membres d'un projet, les libellés des `[[link]]`) utilisent la langue du lecteur quand l'entrée l'a. Le hash que voient les agents couvre aussi les traductions : un changement du seul français est donc aussi une nouvelle révision pour eux ; `originalHash` laisse les traductions de côté.
