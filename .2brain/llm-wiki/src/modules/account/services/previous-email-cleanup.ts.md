---
source: src/modules/account/services/previous-email-cleanup.ts
source_sha256: 769ebd1bfe66bbd460566f0b079f39358b599330ec57fedda39d9d9247ab6396
context_sha256: 8192bb263a61887ec6c9913c446484fa66319bde2affc73994a4e75195425188
generated_at: 2026-12-29T06:23:16.817743+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/previous-email-cleanup.ts

## Purpose
Implements the nightly `reap:previous-emails` sweep. It forgets the previous email address of every account whose undo window for an email change has ended. Sessions and one-time tokens need no sweep, because each row carries its own TTL date and the database deletes it.

## Key elements
- `reapLapsedPreviousEmails(): Promise<number>` is the only export. It ends the `changed` state of each account whose undo window has closed. It clears the previous address that was kept for undo, and it clears any change still waiting from that window. It returns the number of accounts cleared. It calls `accountUserService.clearLapsedPreviousEmail(new Date())`.

## Relationships
- `src/modules/users/friends/account.ts`: provides `accountUserService`. This file passes the current time to `clearLapsedPreviousEmail`, and that call does the clearing.
- `src/modules/account/jobs.ts` and `src/modules/account/services/index.ts` are graph neighbors. Nothing in this file shows how they use it. The `reap:previous-emails` job name suggests the nightly job lives in `jobs.ts`.
- `../domain/email-change.ts`: the doc comment cites its `lapse` edge as the transition this cleanup corresponds to. It is not imported.

## Notes
- The cleanup is for data minimisation. Once the undo window has closed, nothing can restore the previous address, so it has no further use.
- The file holds no query logic. It passes `new Date()` as the cutoff, and `clearLapsedPreviousEmail` decides which accounts are lapsed.
