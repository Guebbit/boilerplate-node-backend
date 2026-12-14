---
source: src/infrastructure/security/reencrypt.ts
source_sha256: e1693cd00a80d0c0d49586b6d7c7f8caf57f07fbe8b5873b70a01a47db8ccada
context_sha256: d8ebe8fd912aac51c685174948a696a49155035901e1c07eeefc10622402149f
generated_at: 2026-12-14T08:05:17.871256+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/security/reencrypt.ts

## Purpose
Re-encrypts the stored secrets of one collection onto the newest key of their key ring, so a key rotation can retire the old key. Owning modules describe where their encrypted fields live. This file does the batching, rewrapping and writing, and nothing else re-encrypts an old row.

## Key elements
- `reencryptOf(model)`: returns a `(spec, dryRun = false) => Promise<ReencryptReport>` function. A repository exposes it as its `reencrypt` method so the model never leaves the repository.
- `reencryptCollection` (internal): reads the collection in pages of `BATCH_SIZE` (200), sorted by `_id` and read lean. Each page is planned, then written with the driver's `collection.bulkWrite`. It recurses with the last `_id` as the cursor until a page comes back short.
- `ReencryptJob<TDocument>`: the model, an optional `filter`, an optional `select`, `fieldsOf(document)` returning the encrypted fields, and `ring` (first entry is the target key).
- `ReencryptSpec<TDocument>`: a `ReencryptJob` without `model`.
- `EncryptedField`: `path` (dotted, used as the write target), `stored` ciphertext, `binding` (must match the one it was written under) and `label` (used in the report and in errors).
- `ReencryptReport`: `found` (label → key label → count, tallied before any move; labels no ring key has are `unknown`), `rewritten`, and `unreadable` (`{ field, documentId }` entries).
- `emptyReport()` and `mergeReports(a, b)`: create a report and combine two of them. `mergeReports` merges `found` side by side, which assumes labels don't collide across collections, and sums `rewritten`.
- `planField` / `planPage` (internal): tally each field. In a real run they call `rewrapVersionedSecret` and emit an `updateOne` only if the value changed. In a dry run they only check that the value decrypts.

## Relationships
- `./versioned-secret`: supplies `decryptVersionedSecret`, `rewrapVersionedSecret`, `keyVersionOf`, and the `SecretBinding` and `VersionedKey` types. All cryptography is delegated there.
- `scripts/ops/reencrypt.ts`: the ops script that runs this, going through the owning modules' services and repositories. Its behavior is covered by `tests/unit/scripts/ops/reencrypt.test.ts`.
- `src/kernel/registry.ts`, `tests/unit/infrastructure/http/validation-messages.test.ts`, `tests/unit/scripts/contracts/response-headers.test.ts` and `tests/unit/scripts/docs/document-facts.test.ts` are graph neighbors. No direct interaction is visible in this file.

## Notes
- **Idempotent:** a value already on the newest key yields no write, so a second run writes nothing.
- **Concurrency-safe:** each write filters on `_id` and the exact ciphertext that was read. A concurrent edit wins, and the row is picked up on the next run.
- **Quiet writes:** the driver's `bulkWrite` bypasses mongoose, so there are no hooks, no `updatedAt` change and no new ETag. Only the envelope changes, not the content.
- **Dry run:** it decrypts every value to find the unreadable ones. It records the field label and document id, never the value, and `rewritten` stays 0.
- **Error handling:** a decryption failure in a real run is not caught by this file. It comes from `rewrapVersionedSecret`, and no catch appears in the code for that path. Only the dry-run check `isReadable` swallows failures, deliberately.
- **Recursion:** paging is done by promise-chained recursion, with `report` mutated in place across pages.
