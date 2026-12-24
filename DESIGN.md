---
name: Memoria
description: An organisation's standards, recipes and skills, published as reviewed component datasheets.
colors:
  paper: '#ffffff'
  ink: '#16181b'
  ink-2: '#464c55'
  ink-3: '#646a73'
  rule: '#c9cdd3'
  rule-faint: '#e6e8eb'
  wash: '#f4f5f6'
  spot: '#d7261e'
  spot-text: '#c4211a'
  ins: '#e2f1e5'
  ins-ink: '#14532d'
  del: '#fbe4e2'
  del-ink: '#8a1c16'
  code-string: '#2f4f3a'
  code-constant: '#4a3a73'
typography:
  display:
    fontFamily: 'Archivo Variable, Archivo, Helvetica Neue, Arial, sans-serif'
    fontSize: '2.5rem'
    fontWeight: 680
    lineHeight: 1.08
    letterSpacing: '-0.018em'
  partno:
    fontFamily: 'Archivo Variable, Archivo, Helvetica Neue, Arial, sans-serif'
    fontSize: '2.5rem'
    fontWeight: 720
    lineHeight: 1.08
    letterSpacing: '-0.005em'
    fontVariation: "'wdth' 72"
  partno-small:
    fontFamily: 'Archivo Variable, Archivo, Helvetica Neue, Arial, sans-serif'
    fontSize: '1.5rem'
    fontWeight: 720
    lineHeight: 1.08
    letterSpacing: '-0.005em'
    fontVariation: "'wdth' 72"
  partno-mobile:
    fontFamily: 'Archivo Variable, Archivo, Helvetica Neue, Arial, sans-serif'
    fontSize: '1.375rem'
    fontWeight: 720
    lineHeight: 1.08
    letterSpacing: '-0.005em'
    fontVariation: "'wdth' 72"
  wordmark:
    fontFamily: 'Archivo Variable, Archivo, Helvetica Neue, Arial, sans-serif'
    fontSize: '1.125rem'
    fontWeight: 780
    letterSpacing: '0.01em'
    fontVariation: "'wdth' 125"
  headline:
    fontFamily: 'Archivo Variable, Archivo, Helvetica Neue, Arial, sans-serif'
    fontSize: '1.75rem'
    fontWeight: 680
    lineHeight: 1.08
    letterSpacing: '-0.018em'
  title:
    fontFamily: 'Archivo Variable, Archivo, Helvetica Neue, Arial, sans-serif'
    fontSize: '1.25rem'
    fontWeight: 650
    lineHeight: 1.25
    letterSpacing: '-0.005em'
  body:
    fontFamily: 'Archivo Variable, Archivo, Helvetica Neue, Arial, sans-serif'
    fontSize: '1.0625rem'
    fontWeight: 400
    lineHeight: 1.6
  body-ui:
    fontFamily: 'Archivo Variable, Archivo, Helvetica Neue, Arial, sans-serif'
    fontSize: '1rem'
    fontWeight: 400
    lineHeight: 1.5
  table-body:
    fontFamily: 'Archivo Variable, Archivo, Helvetica Neue, Arial, sans-serif'
    fontSize: '0.9375rem'
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: "'tnum' 1"
  small:
    fontFamily: 'Archivo Variable, Archivo, Helvetica Neue, Arial, sans-serif'
    fontSize: '0.875rem'
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: 'Archivo Variable, Archivo, Helvetica Neue, Arial, sans-serif'
    fontSize: '0.75rem'
    fontWeight: 650
    lineHeight: 1.2
    letterSpacing: '0.05em'
    fontVariation: "'wdth' 88"
  label-micro:
    fontFamily: 'Archivo Variable, Archivo, Helvetica Neue, Arial, sans-serif'
    fontSize: '0.6875rem'
    fontWeight: 700
    letterSpacing: '0.06em'
    fontVariation: "'wdth' 88"
  state:
    fontFamily: 'Archivo Variable, Archivo, Helvetica Neue, Arial, sans-serif'
    fontSize: '0.8125rem'
    fontWeight: 700
    letterSpacing: '0.06em'
    fontVariation: "'wdth' 88"
  mono:
    fontFamily: 'JetBrains Mono Variable, JetBrains Mono, ui-monospace, SF Mono, Menlo, Consolas, monospace'
    fontSize: '0.875rem'
    fontWeight: 400
    lineHeight: 1.6
    fontFeature: "'liga' 0, 'calt' 0"
rounded:
  none: '0'
spacing:
  gutter: '3.5rem'
  gap: '3rem'
  aside: '18.5rem'
  page: '80rem'
  pad: 'clamp(1rem, 4vw, 2.5rem)'
  measure: '70ch'
  section: '2.25rem'
components:
  button:
    backgroundColor: '{colors.paper}'
    textColor: '{colors.ink}'
    typography: '{typography.small}'
    rounded: '{rounded.none}'
    padding: '0.5rem 1rem'
    height: '2.5rem'
  button-hover:
    backgroundColor: '{colors.wash}'
  button-primary:
    backgroundColor: '{colors.ink}'
    textColor: '{colors.paper}'
    typography: '{typography.small}'
    rounded: '{rounded.none}'
    padding: '0.5rem 1rem'
    height: '2.5rem'
  button-danger:
    backgroundColor: '{colors.paper}'
    textColor: '{colors.spot-text}'
    rounded: '{rounded.none}'
    padding: '0.5rem 1rem'
    height: '2.5rem'
  input:
    backgroundColor: '{colors.paper}'
    textColor: '{colors.ink}'
    typography: '{typography.body-ui}'
    rounded: '{rounded.none}'
    padding: '0.5rem 0.65rem'
    height: '2.5rem'
  code-listing:
    backgroundColor: '{colors.wash}'
    textColor: '{colors.ink}'
    typography: '{typography.mono}'
    rounded: '{rounded.none}'
    padding: '0.85rem 4.5rem 0.85rem 0.75rem'
  inline-code:
    backgroundColor: '{colors.wash}'
    textColor: '{colors.ink}'
    rounded: '{rounded.none}'
    padding: '0.05em 0.25em'
  spec-table-header:
    textColor: '{colors.ink}'
    typography: '{typography.label}'
    padding: '0.55rem 1rem 0.5rem 0'
  spec-table-cell:
    textColor: '{colors.ink}'
    typography: '{typography.table-body}'
    padding: '0.6rem 1rem 0.6rem 0'
  kind-label:
    textColor: '{colors.ink-2}'
    typography: '{typography.label}'
  state-mark:
    textColor: '{colors.ink}'
    typography: '{typography.state}'
  state-mark-alert:
    textColor: '{colors.spot-text}'
  state-mark-retired:
    textColor: '{colors.ink-3}'
  rule-level:
    textColor: '{colors.ink}'
    typography: '{typography.state}'
    width: '5rem'
  rule-level-soft:
    textColor: '{colors.ink-2}'
  tab:
    textColor: '{colors.ink-2}'
    padding: '0.4rem 0 0.55rem'
  tab-current:
    textColor: '{colors.ink}'
  wikilink-missing:
    textColor: '{colors.spot-text}'
  wordmark:
    textColor: '{colors.ink}'
    typography: '{typography.wordmark}'
  section-number:
    textColor: '{colors.spot-text}'
    typography: '{typography.title}'
  head-rule:
    backgroundColor: '{colors.spot}'
    height: '6px'
---

# Design System: Memoria

## Overview

**Creative North Star: "The Component Datasheet"**

Every page is set as a printed electronics datasheet: a white offset sheet, near-black ink, and a single vermilion spot colour. The slug is a part number set large in condensed bold, the problem is the title, the environment is an operating-conditions table, the procedure is numbered decimally, and provenance closes the sheet as a signed, dated foot. Structure comes from horizontal rules, a fixed numbering gutter and alignment. Nothing is enclosed.

The density is that of a reference document read with a terminal open beside it. Tables are hairline and tabular-figured. Prose holds a 70ch measure, while code listings, tables and step rules run to the column edge. State is never a coloured badge. It is a word set in condensed capitals, in ink, and it turns vermilion only when it is a warning. Motion is almost absent: nothing animates on load, state changes take 150 ms, and the step tick draws as a stroke.

Light and dark are the same sheet. Dark mode inverts paper and ink (#111214 paper, #e8e9eb ink), lifts the spot to a brighter vermilion, and keeps every structural rule.

**Key Characteristics:**

- White sheet, near-black ink, one vermilion spot colour; greys only as ink steps and rules.
- Horizontal rules do the structuring: a 2px ink rule closes the head, opens the aside and the sign-off, and 1px ink or grey rules divide rows.
- Square corners everywhere, with no shadows, cards, pills or enclosing boxes.
- Archivo grotesk throughout, using its width axis: condensed (72%) for part numbers and 88% for capitals labels. JetBrains Mono only for commands, hashes and slugs.
- A three-column sheet: numbering gutter, body, sticky information aside.
- Change bars in the margin mark what a revision changed.

## Colors

One spot colour on a monochrome ink-and-paper sheet. Every non-spot colour is either ink, a lighter ink step, or a rule.

### Primary

- **Signal Vermilion** (spot): the 6px head rule across the top of every page, 2px top rules on alert notices and error flashes, the border of danger buttons, link underlines on hover, the `[aria-invalid]` field border and the text-selection tint (24% mix). In dark mode it becomes #f2483b.
- **Vermilion Text** (spot-text): the darker vermilion used wherever the spot colour sets type: section numbers, table-of-contents numbers, the Preview / Not reviewed / Objected / Suspended / Refused state words, wiki links whose target does not exist yet, field errors and danger-button labels. It exists so the spot colour reaches text contrast (about 5.6:1 on paper). In dark mode it becomes #ff6a5c.

### Neutral

- **Offset White** (paper): the sheet, the default button fill and the fill of input fields.
- **Press Ink** (ink): body text, headings, primary buttons, 2px structural rules, table header rules, focus outlines, change bars and the step tick.
- **Second Ink** (ink-2): summaries, ledes, nav links and tabs at rest, secondary metadata, notice text, entry kind labels, and the SHOULD and MAY requirement levels.
- **Third Ink** (ink-3): captions, `dt` labels, hints, list markers, code-language captions, retired states (Superseded, Withdrawn, Rejected, Reverted), placeholders and the step-box stroke at rest.
- **Hairline Grey** (rule): row dividers, the masthead and foot rules, top and bottom rules on code listings, link underlines at rest.
- **Faint Hairline** (rule-faint): dividers inside aside lists, between steps and pitfalls, and between findings.
- **Proof Wash** (wash): the only fill. It is used for code listings, inline code, button hover and the table-row hover (70% mix).

### Tertiary (diff and code)

- **Insert Green / Insert Ink** (ins, ins-ink) and **Delete Rose / Delete Ink** (del, del-ink): reserved for `<ins>` and `<del>` in revision diffs. Do not use them for status.
- **Code String** (code-string) and **Code Constant** (code-constant): the only syntax colours. Keywords, functions and links stay in ink, and comments and punctuation use third ink. The highlighting is deliberately close to monochrome.

### Named Rules

**The One Spot Rule.** Vermilion is the only chromatic colour outside diffs and code. It marks structure (the head rule and section numbers) and alarm (preview or objection states, errors and danger). It never fills a surface.

**The Ink State Rule.** A reviewed or neutral state is set in ink, a state that needs attention in vermilion text, and a retired state in third ink, struck through when it is Rejected, Withdrawn or Reverted. A state never gets its own background colour.

## Typography

**Display Font:** Archivo Variable (fallback Helvetica Neue, Arial), loaded with its width axis
**Body Font:** Archivo Variable
**Label/Mono Font:** JetBrains Mono Variable (fallback ui-monospace, SF Mono, Menlo, Consolas), with ligatures off

**Character:** A single grotesk does every job by changing weight and width instead of family. The condensed bold part number and the condensed capitals labels give the page its datasheet voice. Mono is a material that marks text you can copy or verify, never decoration.

### Hierarchy

- **Display** (680, 2.5rem, 1.08, -0.018em): the sheet title (h1), max 24ch. It drops to 1.875rem below 44rem.
- **Part number** (720, 2.5rem, width 72%): the slug, right-aligned opposite the title. It is set at the small size (1.5rem) when the slug is longer than 26 characters and on every small sheet head (revision, edit). On mobile, where it reads first, it drops to 1.375rem, and the small size to 1.125rem, so a long slug never outweighs a short one.
- **Headline** (680, 1.75rem): the title on secondary sheets (`h1.small`), max 30ch.
- **Title** (650, 1.25rem, 1.25): numbered section headings and listing heads. The number sits in the gutter, set in vermilion text at weight 700.
- **Body** (400, 1.0625rem, 1.6): entry prose, steps, summaries. Text holds a 70ch measure.
- **Body UI** (400, 1rem, 1.5): base text, inputs, pitfall causes and fixes.
- **Small** (400, 0.875rem): nav, aside data, hints, notices, buttons (600).
- **Label** (650, 0.75rem, 0.05em, uppercase, width 88%): table column headers and form row heads. The entry kind (Recipe, Standard, Skill) uses the same voice in second ink, inline in doclines and in a Type table column.
- **Micro label** (700, 0.6875rem, 0.06em, uppercase, width 88%): pitfall `dt` labels and finding severities. Code-language captions use the same size at 650.
- **Table body** (400, 0.9375rem, tabular): spec-table cells.
- **State** (700, 0.8125rem, 0.06em, uppercase, width 88%): state words and the MUST / SHOULD / MAY requirement levels of standard rules.
- **Wordmark** (780, 1.125rem, width 125%, 0.01em): the instance name in the masthead, the only expanded setting. "Memoria" appears only in the foot ("Runs on Memoria").

### Named Rules

**The Width Axis Rule.** Hierarchy comes from Archivo's weight and width axes, not from added families. Use condensed width for identifiers and labels, normal width for reading, and expanded width only for the wordmark.

**The Copyable Mono Rule.** Mono only sets material a reader copies or checks: commands, code, hashes, slugs and endpoints. It is set at 0.875em with ligatures off.

**The Tabular Rule.** Every number that aligns or counts (section and step numbers, versions, sizes, hashes, counts) uses tabular figures.

## Layout

The page is an 80rem frame with fluid side padding (`clamp(1rem, 4vw, 2.5rem)`). Every page opens with the full-width 6px spot rule and a masthead in which the instance name sits left and the nav right, followed by a separate account link (the handle, or "Sign in"), closed by a hairline. The sheet head is a two-column grid: the title, summary and tags on the left, with the part number and docline (`r3 · date · STATE`) right-aligned. The head closes with a 2px ink rule. Every page opens with this head, Admin and Setup included; Admin carries no part number. Small sheet heads (revision, edit) use the headline title and the small part number.

Below the head the sheet is a three-column grid: a 3.5rem numbering gutter, the body, and an 18.5rem aside, with a 3rem gap between columns. Section numbers, step numbers and pitfall numbers all hang in the gutter, so the decimal numbering forms one vertical line. Sections start 2.25rem apart. The aside is sticky (top 1.5rem) and stacks titled `info` blocks, each with a 1px ink rule under its heading and faint hairlines between rows.

Responsive behaviour:

- **Below 68rem:** the aside drops under the body behind a 2px ink rule, re-flows into auto-fit 16rem columns, and the "On this sheet" contents are hidden.
- **Below 44rem:** the masthead becomes a grid: the instance name and the account link share the first row, and the nav runs as one horizontally scrolling row beneath them, bleeding to the frame edge, with no scrollbar and a mask that fades its last 3rem to show there is more. The gutter and gap collapse to 0 and the head becomes one column, with the part number moved first. Section numbers run inline before titles, and spec tables marked `stack` turn into labelled rows.
- **Print:** the nav, aside, foot and copy buttons are dropped.

The rhythm uses small rem steps (0.25, 0.5, 0.75, 1, 1.25, 1.5rem) inside components, and larger fixed breaks between them: 2.25rem between sections, 3rem before listings, 4rem before the sign-off and 6rem before the foot.

## Elevation & Depth

The system is flat and uses no shadows at all. Depth is replaced by rule weight: a 2px ink rule is the strongest division (the head closure, the sign-off, the stacked aside, and the top rule on alert notices, which is 2px spot), a 1px ink rule opens a table or a list, and a 1px grey or faint hairline separates rows. The one fill, the wash, marks a code listing or a hover, never a raised surface.

### Named Rules

**The Paper Rule.** Nothing floats above the sheet. If an element seems to need a shadow, give it a heavier rule or a wash instead.

**The Change Bar Rule.** A 3px ink bar in the left margin marks a section or diff field that changed in the shown revision, as on a revised datasheet. It is the only vertical mark in the system.

## Shapes

Every corner is square (radius 0, set explicitly on form fields). Forms are drawn with lines instead of outlines. Code listings get top and bottom rules but no side borders. Buttons and inputs are the only fully stroked rectangles, because they are controls. The step marker is a 13px hairline square drawn in SVG, into which an ink tick is stroked. Tags are plain links prefixed with a third-ink `#`, not chips.

## Components

### Buttons

Plain printed controls, stroked in ink.

- **Shape:** square, 1px ink border, minimum height 2.5rem, padding 0.5rem 1rem, label at 0.875rem and weight 600.
- **Default:** paper fill, ink label. Hover fills with wash (150 ms ease-out).
- **Primary:** ink fill, paper label. Hover mixes 86% ink into paper.
- **Danger:** spot border, vermilion-text label. Hover tints the fill to 8% spot.
- **Disabled:** 45% opacity, not-allowed cursor. While busy (`aria-busy`) the cursor shows progress.
- **Link-style action (`linkish`):** a borderless text button in second ink with a rule-coloured underline that turns spot on hover. Use it for secondary actions such as "Clear marks".
- **Focus:** a 2px ink outline, offset 2px. This applies everywhere.
- **Decision pair:** a review is decided in one click, Primary "Approve" beside Danger "Object", under one comment field. Objecting with an empty comment marks the field invalid and focuses it instead of sending.

### Inputs / Fields

- **Style:** square, 1px third-ink stroke, paper fill, padding 0.5rem 0.65rem, 1rem Archivo. Textareas default to mono at 0.875rem, size to their content and resize vertically.
- **Hover / Focus:** the stroke turns ink. On focus a 2px ink outline sits flush (offset 0).
- **Error:** an `aria-invalid` field gets a spot border, with a 0.875rem vermilion-text message at weight 600 below it. Hints are 0.875rem third ink.
- **Labels:** 0.875rem at weight 650, above the field with a 0.35rem gap.
- **File inputs:** the native control stays, with its selector button drawn as a secondary button (1px ink stroke, paper fill, 0.875rem weight 600, wash on hover). The file name beside it is 0.875rem second ink.

### Navigation

The masthead nav is a row of six or seven 0.875rem words in second ink (Library, Propose, Changes, Review, Connect an agent, and Admin for admins), with the account link set apart after it in the same voice. Hover turns them ink. The current page is ink with a 1px ink underline rule. A count, such as the review queue, follows in tabular ink at weight 650. Below 44rem the nav becomes the single scrolling row described in Layout. The foot repeats a short signed line and machine links in third and second ink above a hairline.

### Tabs

Type tabs on the library (All, Articles, Recipes, Standards, Skills, Datasheets, each with a count) and the admin tabs share one form: 600-weight words in second ink spaced 2rem apart over a 1px grey rule. The current tab turns ink and takes a 2px ink underline that sits on the rule. Tabs are never boxed or filled.

### Library Filters

Under the tabs, rows of 0.875rem words, each opened by a third-ink label in a 4rem column: Spaces, Tags and Read in. Values are second-ink links with their count in third ink; the current one turns ink at weight 650 over a 1px ink rule. The Tags row keeps only the ten most used tags of the type shown, after a **Tag Picker**: a small search field ("All 412 tags") whose list drops under it as the editor's completion list does, square and ink-bordered, each tag with its count right-aligned in tabular third ink, the chosen row inverted. Typing narrows it (tags that start with the text first), the arrow keys move, Enter filters; without JavaScript the field is a plain GET form. The Read in row (English, Français, then a third-ink count of what is translated) appears once anything is translated.

### Language Switch

A translated sheet sets its languages under the docline, right-aligned: the language names in their own language (English, Français) in second ink, 1rem apart, the one read in ink at weight 650 over a 1px ink rule, like the masthead's current page. Reading in French sets the title, summary and body in French with `lang="fr"`, and the datasheet's own headings follow (Faits clés, Stack technique, Plan du code, Glossaire, Dans ce projet); Memoria's own words (the aside, the revision history, the sign-off) stay English. A notice in the reading language says when the French follows an older English text, or that there is no French yet, each with a link to translate.

### Type Chooser

The editor offers the five entry kinds as a five-column row of radio options (three, then two, on narrower screens) between a 1px ink rule above and a grey rule below, separated by a 2rem gap only. Each option is a bold name with a 0.875rem second-ink line under it. The selected name takes a 2px underline. Below 44rem the options stack, divided by faint hairlines.

### Spec Table

This is the datasheet's main instrument. A 1px ink rule sits above the header row and another below it. Header cells use the condensed uppercase label voice, body cells sit at 0.9375rem with tabular figures and 1px grey rules between rows. Hovered rows take a 70% wash. Numeric columns align right. Secondary lines inside a cell drop to 0.875rem third ink. Below 44rem a stacked table turns into labelled rows. The entry table and the review-queue table are the same spec table, with the entry kind in a Type column set as a kind label.

### State Mark

A single word in condensed uppercase, never in a badge. Reviewed and In review are set in ink. Preview, Not reviewed, Objected, Suspended and Refused are set in vermilion text. Superseded, Withdrawn, Rejected and Reverted are set in third ink, and Withdrawn, Rejected and Reverted are also struck through. The review queue uses the same words.

### Numbered Section

The `h2` spans the gutter and body: the number (vermilion text, 700, tabular) sits in the gutter and the 1.25rem title in the body column. An optional third-ink aside follows the title. A changed section carries the change bar.

### Standard Rules

A standard's rules form a ruled list opened by a 1px ink rule, with grey hairlines between rules. Each rule number (R1, R2…) hangs in the gutter in bold tabular figures. A 5rem column carries the requirement level in the state voice: MUST in ink, SHOULD in second ink, MAY in second ink at 600. The rule text follows at body size. Below 44rem the number and level columns narrow to 2.25rem and 4.5rem.

### Step Marker (signature)

Each procedure step has a numbered button in the gutter: a hairline square and a decimal number (`2.1`). Clicking it marks the step as run, and an ink tick strokes into the square in 150 ms (`cubic-bezier(0.16, 1, 0.3, 1)`) while the number fades to third ink. Marks are kept per revision. A ruled status line reports "You stopped at 2.4" with a link to that step. Steps are separated by faint hairlines.

### Code Listing

A full-column wash band with 1px grey rules above and below and no side borders or radius. Code is set in mono at 0.875rem with 1.6 line height. A language caption is set top-left in condensed uppercase third ink at 0.6875rem (omitted for bash), and a text "Copy" button sits top-right in second ink. Inline code takes the wash with 0.05em 0.25em padding.

A skill's files are listed as code listings, each under a 0.875rem path line: the path in mono at weight 600 without the wash, then a second-ink token count and a "Raw" link.

### Wiki Link

A `[[slug]]` link between entries is an ordinary link. When its target does not exist yet, it is set in vermilion text with a dotted underline.

### Notice and Flash

A full-width ruled strip of 0.875rem second ink. A state word sits on the left and the sentence on the right. Alert notices and error flashes add a 2px spot top rule, and success flashes a 2px ink top rule. A flash that carries notes, like the one after a Markdown import, lists them below the sentence as a square-bulleted list in second ink at weight 400.

### Datasheet Sheet

A datasheet reads as a component datasheet: numbered sections for Key facts (square vermilion bullets, the agent's first layer), Stack (the spec table), Code map (a two-column spec table, paths in mono), Glossary (a two-column definition grid with hairlines), then its free sections, each with its size in tokens as the section's aux note. Mermaid diagrams sit in a 1px rule-bordered figure, drawn in ink on paper; until drawn, or if they cannot be, the figure shows the source. A project datasheet ends with "In this project": its features, domains, standards, recipes and skills, grouped under small bold labels.

### Article Sheet

An article reads as the sheet's long-form text. Its lead opens the body unnumbered, a step larger than body text (1.125rem), with no heading. Each `##` heading of the text becomes a numbered section with its own entry in "On this sheet", so a long article navigates like a datasheet; `###` stays inside its section as a subhead. The docline ends with a plain "Edit" link, as on a wiki. The sign-off's third field reads "Updated on". The pages that link to the article are listed in the aside under "Linked from".

### Article Editor

The article editor takes the whole sheet width; the checks follow below it instead of in the aside. Above the source runs one bar over a grey rule: on the left, formatting commands as 600-weight second-ink words (Section, Subsection, Bold, Italic, Link, Entry link, List, Numbered, Code, Listing, Table, Diagram) that underline in spot on hover; on the right, the view switch (Write, Preview, Side by side) drawn as tabs, the current view taking a 2px ink underline on the rule. The source is a field like any other: square, 1px third-ink stroke, mono at 0.875rem, a 2px ink outline when focused, highlighted only by weight, italics, the wash for code and third ink for Markdown marks. The preview is the server's rendering, under a 1px ink rule and a third-ink "Preview" label; side by side, the two panes share the width and the preview follows the source's scroll. `[[` opens a completion list of entries, square, ink-bordered, the selected row inverted. A third-ink status line under the source counts words and recalls the Markdown that matters. Below 68rem, Side by side is not offered.

### Translation Form

The translation editor is the entry form lined up with its original: each field shows the English above it in 0.875rem second ink (a square-bulleted list for key facts, the term and its meaning over each glossary row, the section's title in bold), and its field starts as that English until written over. The code map's paths are fixed mono labels, each beside one note field. Long English text (an article, a section) sits behind a Disclosure Strip, "The English text", opening on a wash listing. An article's translation takes the whole sheet with the article editor, as the article editor does.

### Projects Page

One row per project under the sheet head: on the left the project's name (linked), its slug in mono third ink, its summary and its stack as names and versions; on the right its articles, features and domains under small uppercase third-ink labels, each a bold link over a one-line second-ink summary. Below, "Across projects" lists the datasheets that belong to none.

### Problem List (local mode)

On a local Memoria's library, files that did not load sit above the listing under a 2px spot top rule: a bold count heading ("Two files in .memoria/ did not load"), a second-ink sentence that nobody is served them, then one item per file with its path in mono at weight 600, the reason, and the details as a square-bulleted third-ink list. A second list, for files that loaded but whose front matter other tools refuse, takes the same form under a 1px ink rule: nothing is broken, so no spot.

### Demonstration Strip

Under the masthead of a demonstration, one ruled strip on every page: the state word "Demonstration" in ink, then a 0.875rem second-ink sentence and the link to the tour. The account slot reads "Read only" in the voice of the local folder. Links that lead to a change are left out rather than disabled.

### Local Mode Marks

A local Memoria shows the folder its entries come from in place of an account: `.memoria/` in mono third ink at the right of the masthead. The entry docline names the file instead of the revision and state; the sign-off reads "Kept in the repository" (the file path) and "In git" for written and reviewed; tables drop the State and Updated columns and the revision numbers, which only git can tell.

### Disclosure Strip

Secondary tools that most visits skip, such as Import Markdown above the editor or Report a problem in the aside, sit behind a `details` whose summary is a bold 0.875rem link-style label: no marker, a rule-colored underline that turns vermilion on hover. Above the editor it is a full-width strip ruled below, like a notice. It opens by itself when it holds an error.

### Information Aside

Titled blocks, each with a 0.875rem bold heading over a 1px ink rule, followed by a two-column `dl` (third-ink terms, ink values) divided by faint hairlines. Contents entries pair a vermilion number with a link.

### Sign-off

The sheet closes with a 2px ink rule and three signature fields: Written by, Reviewed by, and a third that reads "Verified on" for recipes and skills and "In force since" for standards. An empty field shows a third-ink placeholder ("Awaiting review", "Not reported", "Not yet"). A reviewer who approved their own revision, where self-approval is on, is followed by a third-ink "(author)". Each is a value at weight 600 standing on a 1px ink line, with an extra-small third-ink caption below. Below the fields runs one mono identifier line: `memoria:slug rN · date · sha256:…`.

## Do's and Don'ts

### Do:

- **Do** open every page with the 6px spot head rule and close every sheet head with a 2px ink rule.
- **Do** hang section, step and pitfall numbers in the 3.5rem gutter, set in tabular figures, with section numbers in vermilion text.
- **Do** separate content with rules (2px ink, 1px ink, 1px grey, faint hairline, in that order of weight) rather than with boxes or spacing alone.
- **Do** set states as words: condensed uppercase, ink by default, vermilion text for attention, third ink for retired.
- **Do** mark the current tab with a 2px ink underline sitting on a 1px grey rule, and the current nav word with a 1px ink underline.
- **Do** keep prose to 70ch and let code listings and tables run to the column edge.
- **Do** keep motion to 150 ms ease-out state changes. Nothing animates on load, and reduced motion removes even those.
- **Do** carry both themes: dark is the same sheet with paper and ink inverted and a brighter spot.

### Don't:

- **Don't** use rounded corners, drop shadows, cards, pills or coloured badges.
- **Don't** enclose content in a four-sided box. Buttons, inputs and the step square are the only stroked rectangles.
- **Don't** introduce a second accent colour. Diff green and rose are for `<ins>` and `<del>` only.
- **Don't** fill a surface with vermilion. It is a rule, a number, a state word or an error, never a background.
- **Don't** set prose, headings or labels in mono. Mono is for what the reader copies or verifies.
- **Don't** add a docs-site frame: no sidebar tree, no centred article column, no rounded code cards.
