---
source: src/modules/users/services/reaper.ts
source_sha256: e2b5e709d1a0356cb3137ef2de2c97b95a2acbc2f8cb8b8e83d4ef69ea1607c4
context_sha256: 4b3da29d3ff7f47f5ac1358e4cd851a5d626f90569c41b2148023f1e80ac8ca3
generated_at: 2026-12-29T06:37:10.814871+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/services/reaper.ts

## Purpose
Holds the reads and the minimise stage for the inactivity reaper (`reap:inactive-accounts`). Each reaper stage gets a query that returns only customer accounts. Anyone with a staff role is excluded, because employee accounts end with the employment, decided by a person, and never because of inactivity.

## Key elements
- `customersOnly(accounts)`: asks `accessService.staffHoldersAmong` which of the accounts hold a staff role and drops them. It is marked `@internal` and is shared with `./unverified`.
- `findInactiveUnwarned(cutoff)`: stage one. Accounts inactive past the warning threshold that have never been warned.
- `findWarnedStillInactive(warnedBefore)`: the soft-delete stage. Accounts warned before the given date and not active since.
- `findReaperSoftDeletedPastGrace(cutoff)`: the hard-delete stage. Accounts the reaper soft-deleted that are past the reaper's own grace window.
- `findInactiveUnminimised` (private): accounts quiet since before `cutoff` and not yet minimised for this stretch of inactivity.
- `minimiseInactive(user)` (private): runs every `personalDataMinimisers()` hook for the account, then calls `userRepository.markInactivityMinimised`. The stamp is written only after all hooks succeed.
- `minimiseInactiveBefore(cutoff)`: the minimise stage as a whole. It processes each candidate, logs and counts failures, and returns `{ minimised, failed }`.

## Relationships
- `../repository` (`userRepository`): the source of every candidate query (`findInactiveUnwarned`, `findWarnedStillInactive`, `findReaperSoftDeletedPastGrace`, `findInactiveUnminimised`). It also provides `markInactivityMinimised`.
- `@modules/access` (`accessService`): provides `staffHoldersAmong`, which drives the staff filter.
- `../erasure-registry`: `personalDataMinimisers()` supplies the per-module `personalData.minimise` hooks.
- `../model`: supplies the `UserDocument` type.
- `@infrastructure/adapters/logger`: `logger.error` records failed minimisations.
- `./unverified`: reuses `customersOnly` for its own candidate filtering.

## Notes
- The staff filter is applied after the repository query, in memory, so every stage excludes staff.
- A failed minimisation is not stamped. The account is found again and retried on the next run, and one failure does not stop the rest of the batch.
- Hooks run sequentially per account, and accounts are processed sequentially.
