---
kind: article
slug: how-the-ferry-platform-fits-together
space: general
project: ferry-platform
title: How the ferry platform fits together
summary: What happens between a ticket bought on a phone and a passenger stepping aboard, and why the boats decide so much of it. Read this first if you are new.
tags: [ferry, guide]
---

Saltmarsh Ferries runs four boats between six piers. Nearly everything odd about our software comes from one fact: the boats lose the network a few minutes after they leave.

## From a phone to the gangway

A passenger picks a sailing on the website. The [[booking-api]] keeps the seat for ten minutes while they pay: see [[booking-api-seat-holds]]. Half an hour before departure, the [[boarding-app]] on the crew's phones downloads the manifest. From there on it is alone.

At the pier, the [[departure-boards]] show the next sailings and how full they are.

## Why nothing is deleted

The manifest is a legal document. If a boat gets into trouble, the coastguard asks who was expected aboard, and who boarded. A booking that is cancelled therefore stays, with its date and its reason. This surprises everyone once.

## Why the crew is always right

When the phone and the crew disagree, the crew wins. A passenger scanned twice gets aboard, and someone sorts it out on land. We tried the opposite for one summer, and the queue at Morrow Pier reached the car park.

## Where to go next

- Building or changing an API: [[http-api-conventions]].
- Touching a table: [[postgres-migrations]].
- What we are working on: the plan [[booking-api-2-4-0]].
