---
source: src/modules/users/services/reaper.ts
source_sha256: 26e27dab54ae002b4cb78f104618506c0b18569151dc551136a7019edaecd678
context_sha256: 2f44ad63f0331c89f52b0763b131366e14cc2bd7a401af1ee09c7bceb91463da
generated_at: 2026-12-14T12:24:01.361099+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/services/reaper.ts

## Purpose
Supplies the inactivity reaper (`reap:inactive-accounts`) with its per-stage account reads and its minimise stage. Every read is filtered down to customers only, so accounts holding a staff role are never warned, soft-deleted, hard-deleted or minimised by inactivity alone.

## Key elements
- `customersOnly` (private): asks the access service which of the candidate accounts hold staff roles and drops them.
- `findInactiveUnwarned(cutoff)`: first stage. Accounts inactive past the warning threshold and never warned.
- `findWarnedStillInactive(warnedBefore)`: soft-delete stage. Accounts warned before the given date and not active since.
- `findReaperSoftDeletedPastGrace(cutoff)`: hard-delete stage. Accounts the reaper soft-deleted that are past the reaper's own grace window.
- `findInactiveUnminimised` (private): minimise-stage candidates. Accounts quiet since before `cutoff` and not yet minimised for this stretch of inactivity.
- `minimiseInactive(user)` (private): runs every minimise hook returned by `personalDataMinimisers()` for the account, then stamps it with `userRepository.markInactivityMinimised`.
- `minimiseInactiveBefore(cutoff)`: runs the whole minimise stage. Returns `{ minimised, failed }`.

## Relationships
- `src/modules/users/repository.ts`: `userRepository` runs the actual queries (`findInactiveUnwarned`, `findWarnedStillInactive`, `findReaperSoftDeletedPastGrace`, `findInactiveUnminimised`) and writes the minimised stamp (`markInactivityMinimised`). This file only post-filters the results.
- `src/modules/access/index.ts`: supplies `accessService`, which `customersOnly` uses to find staff holders among the candidates. The neighbor `src/modules/access/services/index.ts` is related through the dependency graph, but this file does not import it directly.
- `src/modules/users/erasure-registry.ts`: supplies `personalDataMinimisers()`, the set of minimise hooks that `minimiseInactive` runs for each account.
- `src/modules/users/model.ts`: provides the `UserDocument` type used throughout.
- `src/infrastructure/adapters/logger.ts`: supplies `logger`, which records a failed minimisation along with the `userId`.
- `src/modules/users/friends/account.ts`: related in the graph, but nothing in this file references it.

## Notes
- Staff exclusion happens after the repository query, in application code. Staff are excluded by design, because an employee's account ends when a person decides so, not through inactivity. The tenant's sole administrator is the case the comments give for why this matters.
- The minimised stamp is written only after every hook succeeds. A failed account stays unstamped, so the next run picks it up again.
- Accounts are minimised one at a time, in sequence. One account's failure is logged and counted, and the rest are still processed.
