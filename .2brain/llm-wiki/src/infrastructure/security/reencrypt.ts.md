---
source: src/infrastructure/security/reencrypt.ts
source_sha256: 855c62e3ee48a688aa75fe0a13476c41e22b1d8f07295435da375394f7035a20
context_sha256: d44d35431a9b5308a2baaf8ea779166cc8d672a8776ac5070c21a4407e422e99
generated_at: 2026-12-29T06:12:34.106365+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/security/reencrypt.ts

## Purpose
Re-encrypts the stored secrets of one collection onto the newest key of their key ring, so a key rotation can retire the old key. Nothing else re-encrypts an old row. Each owning module describes where its encrypted fields are. This file does the batching, rewrapping and writing.

## Key elements
- `reencryptCollection` (internal): pages through the collection by `_id` in batches of 200 (`BATCH_SIZE`), recursing with a cursor. Per page it plans the writes and applies them with the driver's `model.collection.bulkWrite`. It then adds `modifiedCount` to `rewritten` and `writes.length - matchedCount` to `skipped`.
- `reencryptOf(model)`: exported. Returns `(spec, dryRun = false) => Promise<ReencryptReport>`, which binds the engine to a model. Repositories expose it as their `reencrypt` method, so the model never leaves the repository.
- `ReencryptJob` / `ReencryptSpec`: a job holds `model`, an optional `filter`, an optional `select`, `fieldsOf(document)` and `ring`. The first ring entry is the target key. A spec is a job without its model.
- `EncryptedField`: one encrypted value, with a dotted `path` (the write target), the `stored` ciphertext, its `binding` and a `label` for reports and errors.
- `ReencryptReport`: holds `found` (label → key label → count, taken before any move; labels no ring key has are counted as `unknown`), `rewritten`, `skipped` and `unreadable` (`{ field, documentId }`).
- `emptyReport()` and `mergeReports(a, b)`: build an empty report, and combine two reports. `found` maps are spread together and the counts are summed.
- Internal helpers:
  - `tally`: counts a field under its key version.
  - `isReadable`: tries `decryptVersionedSecret` and treats a throw as "unreadable".
  - `writeOf`: builds an `updateOne` filtered on `_id` and the old ciphertext.
  - `planField` and `planPage`: decide which writes a field or page needs.

## Relationships
- `versioned-secret.ts`: supplies `decryptVersionedSecret`, `rewrapVersionedSecret`, `keyVersionOf` and the `SecretBinding` and `VersionedKey` types. All crypto happens there.
- `users/repository.ts` and `webhooks/repository.ts`: expose `reencryptOf(model)` as their `reencrypt` method (inferred from the doc comment; the import is not visible here).
- `users/services/reencrypt.ts` and `webhooks/services/reencrypt.ts`: supply the spec (`fieldsOf`, `ring`, `filter`, `select`) for their collections.
- `scripts/ops/reencrypt.ts`: the ops script that runs this work through those services. The `mergeReports` helper suggests it combines the per-collection reports.
- Tests: `tests/integration/reencrypt.test.ts` and `tests/unit/scripts/ops/reencrypt.test.ts` cover the behavior. `src/kernel/registry.ts` and the two other unit tests (`response-headers`, `document-facts`) are graph neighbors, but this file shows no direct interaction with them.

## Notes
- **Idempotent:** `rewrapVersionedSecret` returns the same string for a value already on the newest key. No write is planned, so a second run writes nothing.
- **Concurrency-safe:** each write filters on `{ _id, [path]: oldCiphertext }`. If the field changed or the row was deleted after the read, the write matches nothing and is counted in `skipped`. The next run picks the row up.
- **Quiet writes:** the driver's `bulkWrite` bypasses mongoose, so there are no hooks, no `updatedAt` change and no new ETag.
- **Dry run:** it decrypts every value to check it, writes nothing and reports failures in `unreadable`. It never records the value itself. `rewritten` and `skipped` stay 0.
- A non-dry run lets a rewrap failure propagate. Only the dry-run readability check swallows errors.
- `modifiedCount` counts per write, so two fields in one document count twice.
- The `cursor` and `report` parameters are internal to the recursion.
