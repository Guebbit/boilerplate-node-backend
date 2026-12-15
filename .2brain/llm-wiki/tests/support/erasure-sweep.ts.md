---
source: tests/support/erasure-sweep.ts
source_sha256: 841d9678c80f15daf5f760ef796e6c526051cd6154723f58f6c769d735cdcd2f
context_sha256: 9a6561012c5bd35b23f430080fbe715d106380b8daf3ec9542008ce2f80d9b37
generated_at: 2026-12-14T13:25:55.288337+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/erasure-sweep.ts

## Purpose
Shared test helper for the "no collection still names the erased account" check. It scans every MongoDB collection for ids or addresses belonging to an erased account. It also lists the collections that are allowed to keep such references after a purge. `tests/integration/erasure.test.ts` was the first user.

## Key elements
- `textOf(value)`: returns `JSON.stringify(value).toLowerCase()`. ObjectIds serialise to hex strings, so a deep text search matches an account whether it is stored as a string or an ObjectId.
- `collectionsNaming(needles)`: takes lower-case ids and addresses. It lists all collections on `mongoose.connection.db`, loads every document in each, and returns the sorted names of collections where any document's text contains any needle. It reads all collections, so a home nobody thought of is still found.
- `KEPT_BY_LAW`: a `const` map of collection name to the reason it may still name the account after purge:
  - `auditlogs`: audit window.
  - `outboxevents`: outbox retention. Published rows are kept 7 days and carry ids only.
  - `webhookdeliveries`: delivery log retention. The `user.erased` delivery is the Art. 19 notice, carries the id only, and the log expires after 30 days.
  - `erasureledgers`: erasure proof that outlives backups, so a restore can re-erase the account. It holds the id only and expires on `NODE_ERASURE_LEDGER_RETENTION_DAYS`.

## Relationships
The neighbor test files (`erasure.test.ts`, `personal-data-export-isolation.test.ts`, `export-note-translations.test.ts`, and `asyncapi-breaking.test.ts`) are linked to this file in the dependency graph. The source shows only that the helper is shared by the erasure tests, with `tests/integration/erasure.test.ts` first. It does not show how the other neighbors use it.

## Notes
- Adding an entry to `KEPT_BY_LAW` is a decision to keep personal data. The file says it is not a way to quiet a failing test.
- The shop's own entries (orders, invoices) are not in this list. The shop's test adds them, so a build without the shop is held to the shorter list.
- `collectionsNaming` needs an active mongoose connection, because it uses `mongoose.connection.db!` with a non-null assertion.
- Every document of every collection is loaded into memory and stringified, so it suits test-sized datasets.
