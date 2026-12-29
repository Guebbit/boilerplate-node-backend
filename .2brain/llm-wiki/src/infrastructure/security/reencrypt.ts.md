---
source: src/infrastructure/security/reencrypt.ts
source_sha256: 855c62e3ee48a688aa75fe0a13476c41e22b1d8f07295435da375394f7035a20
context_sha256: ac5072b9f3a39fb3f967df2552fed1ac3a42975642eab3908c09beaf5c26e9d4
generated_at: 2026-12-29T05:23:46.259637+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/security/reencrypt.ts

## Purpose
Re-encrypts the stored secrets of one collection onto the newest key of their key ring, so a key rotation can retire the old key. Nothing else re-encrypts an old row. Each owning module declares where its encrypted fields are. This file does the batching, rewrapping and writing.

## Key elements
- `reencryptCollection(job, dryRun?, cursor?, report?)` (module-private): the engine. It pages by `_id` ascending, `BATCH_SIZE` = 200, reading lean documents. It recurses until a page comes back short or empty.
- `reencryptOf(model)`: binds the engine to a model and returns `(spec, dryRun = false) => Promise<ReencryptReport>`. A repository exposes this as its `reencrypt` method, so the model never leaves the repository.
- `ReencryptJob<TDocument>`: the model, an optional `filter`, an optional `select` (for hidden fields), `fieldsOf(document)` and the `ring`. The ring's first entry is the target key.
- `ReencryptSpec`: a `ReencryptJob` without `model`.
- `EncryptedField`: `path` (dotted, used as the write target), `stored` ciphertext, `binding` and `label`.
- `ReencryptReport`:
  - `found`: per-label counts by key label, taken before any move. A label no ring key has is counted as `unknown`.
  - `rewritten`: values the database really changed.
  - `skipped`: values changed or deleted between read and write.
  - `unreadable`: values that failed to decrypt, by field and document id. Filled only on a dry run.
- `emptyReport()` and `mergeReports(a, b)`: build a blank report, or combine two. `mergeReports` merges `found` side by side and sums `rewritten` and `skipped`.
- Internal helpers: `tally`, `isReadable`, `writeOf`, `planField` and `planPage`.

## Relationships
- `./versioned-secret` supplies `decryptVersionedSecret`, `rewrapVersionedSecret`, `keyVersionOf`, and the `SecretBinding` and `VersionedKey` types. All the cryptography lives there.
- `scripts/ops/reencrypt.ts` is the ops script that runs this, through the owning modules' services.
- `tests/integration/reencrypt.test.ts` and `tests/unit/scripts/ops/reencrypt.test.ts` test the engine and the script.
- `src/kernel/registry.ts` and the remaining tests are listed as graph neighbors. Nothing in this file shows how they interact with it.

## Notes
- **Idempotent:** `rewrapVersionedSecret` returning the stored value unchanged means no write is planned, so a second run writes nothing.
- **Concurrency-safe:** each `updateOne` filters on `_id` and the exact ciphertext that was read. A concurrent edit wins, and the row is picked up on the next run.
- **Quiet writes:** it uses the driver's `collection.bulkWrite`, below mongoose. There are no hooks, no `updatedAt` change and no new ETag.
- **Counting:** `skipped` is `writes.length - matchedCount`. `modifiedCount` counts per write, so two fields in one document count twice.
- **Dry run:** it writes nothing, so `rewritten` and `skipped` stay 0. It does decrypt every value, to fill `unreadable`. Failures are reported and never thrown. A real run lets decrypt and rewrap errors propagate.
- **Binding:** each field's `binding` must equal the one it was written under.
