---
source: src/modules/users/frontend-links.yaml
source_sha256: 6a11ee26cac70922edba79a609d8e8e8309ac11f76443a6855cda719d676a92e
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-25T00:33:03.317193+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/frontend-links.yaml

## Purpose
Declares frontend link templates for the users module. It defines where in the frontend a user's staff screen lives, so other features (to-dos, tickets, mails) can link staff to a person.

## Key elements
- `staffPages` — top-level group of links that point to staff-facing screens.
  - `user` — the path template `users/{id}`, the staff screen of one account. `{id}` is a placeholder for the account's identifier.

## Relationships
No graph neighbors. The file is pure configuration, with no imports or references to other files visible in its content.

## Notes
- Per the inline comment, to-dos, tickets and mails that point staff at a person link to this page.
- The path is relative (no leading slash or host). The file doesn't show how it is resolved or what substitutes `{id}`.
