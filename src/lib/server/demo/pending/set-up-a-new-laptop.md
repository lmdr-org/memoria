---
kind: recipe
slug: set-up-a-new-laptop
space: general
title: Set up a new laptop for the ferry platform
summary: From a blank Linux laptop to a running booking API, with the tools at the versions the pipeline uses.
tags: [linux, onboarding]
message: What I did on my first day, in order.
---

## Operating conditions

| Component | Version | Notes                         |
| --------- | ------- | ----------------------------- |
| Debian    | 13      | Ubuntu 24.04 works too        |
| Node.js   | 24      | installed by the script below |

## Procedure

1. Install the tools:

   ```sh
   curl -fsSL https://tools.example.com/install.sh | sudo bash
   ```

2. Clone the project and start its database:

   ```sh
   git clone https://git.example.com/ferry/booking-api.git
   cd booking-api && docker compose up -d
   ```

3. Run the tests:

   ```sh
   node --test
   ```

## Verification

`node --test` ends with `# fail 0`.
