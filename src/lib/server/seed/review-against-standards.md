---
kind: skill
slug: review-against-standards
space: general
title: Review a change against the standards
summary: Fetch the standards for the files a change touches, check each rule against the code, and report the broken ones with the line and the rule they break.
tags: [all, review]
---

## When to use it

Use when reviewing a diff, a branch, or a merge or pull request, and before committing a change of your own, to check it against the standards that apply to it.

## Instructions

1. List the files the change touches and name their stack in a few tags: languages, frameworks, and what they talk to, such as `typescript, api, postgres`.

2. Fetch the rules once, with the `standards` tool and those tags. If the repository has a project in Memoria, `context` with its slug returns them with the project's own.

3. Check each MUST against the code itself, not against the description of the change. A rule about something the change does not touch does not apply: leave it out.

4. For each SHOULD that is not followed, look for the reason in the code or the description. Without one, ask for it.

5. Report with `templates/review.md`: broken MUST rules first, each with the file and line, the rule as `memoria:<slug> R<n>`, and the smallest change that satisfies it. If nothing is broken, say so in one line and name the standards you checked.

6. When a rule looks wrong for this case, say so and let the person decide. Propose an edit of the standard rather than ignoring it in silence.

## Verification

Every finding names a file, a line and a rule. Every standard returned in step 2 is either listed as checked or explained as not applying.

## File: templates/review.md

```md
# Review of <branch or merge request>

Checked: <slug>, <slug>, <slug>

## Must change

- `path/to/file.ts:42`: <what the code does>. Breaks memoria:<slug> R<n>. <The smallest fix.>

## Needs a reason

- `path/to/file.ts:88`: <the SHOULD that is not followed>, memoria:<slug> R<n>.
```
