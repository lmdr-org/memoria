---
kind: datasheet
about: feature
slug: plans-and-graph
project: memoria
title: Plans, the ToDo and the graph of projects
summary: How a project's work still to do is kept as plans with numbered tasks that agents tick and add, why a tick reaches agents without a review, and how project datasheets' relations draw the graph of projects.
tags: [plans, tasks, graph, mcp]
---

## Key facts

- A plan is the sixth kind of entry: one version (`target`) or workstream of a project, a stage (active, planned, done, dropped), free text read by part like an article, then its tasks.
- A task has a number that stays with it (`#4`), a line of text, who does it (`agent`, a person's handle or nobody), the project it is done in when not the plan's, and Markdown details: the commands a person runs, never a secret's value.
- A revision that only ticks or unticks tasks of the current text is current at once, and reviewed at once when that text was; its reviewers are those of the text it ticked. New tasks are text and wait for review.
- When people read a newer text than agents, a tick is also recorded on the reviewed text, as a revision that is reviewed but never current, so no agent does the task again.
- `context` lists a project's open plans and the open tasks of its active ones, including tasks other projects' plans give it; `todo` lists open tasks everywhere; `task` ticks, unticks and adds. The server's instructions ask agents to keep plans current.
- Ticking a task does not count toward promotion to reviewer: only approved revisions do.
- A project datasheet names its suite with `part_of:` and the projects it is built on under `## Uses`. Sync renames both, like `[[links]]`, when they point into the same folder.
- The graph is laid out on the server, never by simulation: a band per suite, and a column per depth, from what nothing builds on (left) to what everything builds on (right). The same data always draws the same picture.

## Code map

| Path | What it holds |
| --- | --- |
| `src/lib/server/entries.ts` | changeTasks, recordTicks, listPlans, todoMarkdown, projectsGraph, projectGraph |
| `src/lib/server/content.ts` | the plan schema, numberTasks, onlyTicks, planMarkdown |
| `src/lib/server/memoria-md.ts` | plans and relations in Memoria Markdown: parseTasks, taskMarkdown |
| `src/lib/server/taskAction.ts` | the tick and add-a-task form action, shared by the plan page and the ToDo |
| `src/lib/components/TaskList.svelte` | a list of tasks with their tick boxes |
| `src/lib/graph.ts` | layoutProjects and layoutProject |
| `src/lib/components/Graph.svelte` | the SVG drawing, with its neighbours highlighted |
| `src/routes/todo/`, `src/routes/todo.md/` | the ToDo page and its HTTP twin |
| `src/routes/graph/` | the graph of every project, and of one |

## A plan's file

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

The number, the day it was ticked, `@who` and `+project` are optional, in that order. A task without a number gets the next after the highest.

## Laying out the graph

- A project others are part of is drawn as their band, not as a node. Bands are ordered by size; projects of no suite share the last one.
- Column = one more than the furthest column of the projects that use it, so every edge runs rightwards; a cycle is broken where it is found.
- Inside a cell, projects are ordered by the mean row of their neighbours in other columns, six sweeps alternating direction, from alphabetical order.
- A project named in `## Uses` without a datasheet still gets a node, set in italics.
- One project's graph has three columns: what depends on it or is part of it; the project and its entries by kind; what it builds on, what its entries link to and the projects its plans reach. A plan reaching into a project on the left is drawn leftwards.
