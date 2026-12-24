---
kind: datasheet
about: feature
slug: translations
project: memoria
title: Translations
summary: How articles and datasheets carry a French version for people, kept with each revision and in git beside the original, and how a sheet knows when its French has fallen behind the English.
tags: [i18n, markdown, git]
---

## Key facts

- Entries are written in English; agents only ever read the English. A translation is for people.
- Only articles and datasheets are translated. The words change; the stack, code map paths, tags and project stay the original's.
- A revision holds its translations (`revision.translations`, JSON by language). Saving a translation makes a new revision, reviewed like any edit.
- Each translation records `source`, the hash of the English it was made from. When the English changes and the French does not, the sheet says the French is behind and since which revision.
- An edit that does not touch a translation carries it over from the revision it started from. A sync keeps translations the repository does not have.
- In git a translation is `slug.fr.md` beside the original: `lang: fr` and the original's slug in front matter, French headings for a datasheet's fields.
- The reader's language comes from `?lang=`, then a `lang` cookie, else English: a shared link opens in English.
- A translation gets a quarter more room than its original in every length limit: French runs longer.

## Code map

| Path | What it holds |
| --- | --- |
| `src/lib/entry.ts` | Translation, applyTranslation, the sheet's words in each language |
| `src/lib/server/content.ts` | parseTranslations, originalHash, settleTranslations |
| `src/lib/server/memoria-md.ts` | French headings, serializeTranslation, translationInput |
| `src/lib/server/local/scan.ts` | pairs slug.fr.md with its original |
| `src/lib/server/importing.ts` | fileTranslation, for the API and MCP |
| `src/lib/server/lang.ts` | readingLang: the language a visitor reads in |
| `src/routes/e/[slug]/translate/` | the translation editor |
| `src/lib/components/TranslationForm.svelte` | each field lined up with its English |

## Glossary

| Term | Meaning |
| --- | --- |
| Original | The English text of a revision: what agents read and what a translation translates. |
| Source | The hash of the original a translation was made from. |
| Behind | A translation whose source is not the current original's hash. |

## Where the source comes from

- **The editor** sets it to the revision the translator had in front of them: saving a translation marks it up to date.
- **The API** (`POST /api/entries` with `lang: fr`) sets it from `revision: N` in the front matter, the revision translated; without one, the translation is taken to follow the current text.
- **A sync or a local folder** gives no source: a translation whose words changed is taken to follow the English sent with it, and one whose words did not keep the source it had. So a commit that changes the English alone leaves the French behind.

Fields the translator leaves as the English are not stored: people read the original there, and its changes, until someone translates them.

## Reading

`applyTranslation` puts the French words over the original; anything the translation lacks falls back to the English. A code map note is matched by path. Lists of titles (the library, Projects, a project's members, `[[link]]` labels) use the reader's language when the entry has it. The hash that agents see covers the translations too, so a French-only change is a new revision for them as well; `originalHash` leaves the translations out.
