# Security

## Report a vulnerability

Open the **Security** tab of this repository and choose **Report a vulnerability**. The report stays private between you and the maintainers until a fix is out. Please do not open a public issue for it.

Say which version you run, what you did, and what happened. A failing request or a short script helps more than a severity score.

Memoria is maintained in spare time. You will get an answer, but no delay is promised.

## What counts

Memoria's promise is that agents only read what a person approved. Anything that breaks it is a vulnerability:

- content that reaches agents without a review, or that a reviewer cannot see;
- a way around the checks for hidden characters, HTML comments or secrets;
- access to a members-only instance without an account or a token;
- a member doing what only an owner or an admin may do;
- the usual ones: script injection, request forgery, reading files outside the folder in local mode.

The checks that _flag_ text, such as prompt-injection phrasing, help a reviewer and cannot catch everything. A phrase they miss is a bug: an ordinary issue is fine.

## Versions

Fixes go into the latest release.
