---
kind: standard
slug: bug-fixes-carry-a-test
space: general
title: A bug fix comes with the test that would have caught it
summary: Reproduce the bug in a test, watch it fail, then fix it. The test and the fix travel together, so the bug cannot come back unseen.
tags: [all, testing]
---

## Rules

- MUST: Write a test that fails because of the bug, and run it to see it fail, before changing the code.
- MUST: Put the test and the fix in the same merge or pull request.
- MUST: Test what the person who reported the bug saw, not the line that happened to be wrong.
- SHOULD: Name the test after the symptom: `keeps the seat when the payment is retried`, not `fix #214`.
- MAY: Skip the test when the bug is only visual or lives in configuration. Say in the description how the fix was checked instead.

## Rationale and exceptions

A test written after the fix often passes for the wrong reason. Seeing it fail first is the only proof that it tests the bug.
