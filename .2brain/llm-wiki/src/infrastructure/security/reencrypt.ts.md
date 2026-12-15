---
source: src/infrastructure/security/reencrypt.ts
source_sha256: e1693cd00a80d0c0d49586b6d7c7f8caf57f07fbe8b5873b70a01a47db8ccada
context_sha256: 4ae624a2e573193e238cef27aa7cec7b62745c173464ed38131188411e4d6f30
generated_at: 2026-12-14T10:57:00.277831+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/security/reencrypt.ts

## Purpose
Generic engine that re-encrypts the stored secrets of one collection onto the newest key of their key ring, so that a key rotation can retire the old key. Each owning module describes where its encrypted fields live; this file handles paging, rewrapping and writing. It is the only thing that re-encrypts old rows.

## Key elements
- `EncryptedField` — one encrypted value in a document: dotted `path` (write target), `stored` ciphertext, `binding` it was written under, and a `label` used in reports and errors.
- `ReencryptJob<TDocument>` — what a module hands the engine: `model`, optional `filter` and `select` (for hidden fields), `fieldsOf(document)` returning the document's `EncryptedField[]`, and the `ring` (first entry is the target key).
- `ReencryptSpec<TDocument>` — a `ReencryptJob` minus `model`; what a service supplies while the repository adds the model.
- `ReencryptReport` — `found` (label → key label → count, tallied before any move; `unknown` if no ring key matches), `rewritten` count, and `unreadable` (field and document id, filled in dry runs only).
- `reencryptOf(model)` — returns a `(spec, dryRun = false) => Promise<ReencryptReport>` function. Repositories expose it as their `reencrypt` method so the model stays inside the repository.
- `emptyReport()` / `mergeReports(a, b)` — create a blank report, and combine two (`found` maps are merged by spread, `rewritten` summed, `unreadable` concatenated).
- Internal helpers: `tally`, `isReadable`, `writeOf`, `planField`, `planPage`, and `reencryptCollection`, which does the paging.

## Relationships
- `./versioned-secret` — supplies `decryptVersionedSecret`, `rewrapVersionedSecret`, `keyVersionOf`, and the `SecretBinding` and `VersionedKey` types. All cryptography is delegated there.
- `src/modules/users/repository.ts` and `src/modules/webhooks/repository.ts` — presumably expose `reencryptOf(model)` as their `reencrypt` method, as the `reencryptOf` doc describes.
- `src/modules/users/services/reencrypt.ts` and `src/modules/webhooks/services/reencrypt.ts` — presumably build the `ReencryptSpec`s describing each module's encrypted fields.
- `scripts/ops/reencrypt.ts` — the `reencrypt` ops script that runs this, through the owning modules' services.
- `src/kernel/registry.ts` — a graph neighbor, but this file shows no direct interaction with it.
- `tests/unit/scripts/ops/reencrypt.test.ts` — tests of the ops script. `response-headers.test.ts` and `document-facts.test.ts` are also graph neighbors, with no interaction visible in this file.

## Notes
- **Paging:** reads 200 rows (`BATCH_SIZE`) at a time, sorted by `_id` and resuming after the last `_id` seen. It recurses over pages, so memory stays flat.
- **Idempotent:** `rewrapVersionedSecret` returning the same string means the value is already on the newest key, and no write is emitted.
- **Concurrency-safe:** each `updateOne` filters on `_id` and the exact ciphertext that was read. A concurrent edit makes the write match nothing, and the row is picked up on the next run. `rewritten` counts the writes issued, not the writes that matched.
- **Quiet writes:** uses the driver's `model.collection.bulkWrite`, bypassing mongoose hooks. There is no `updatedAt` change and no new ETag.
- **Dry run:** nothing is written, and `rewritten` stays 0. Every value is decrypted, and failures are recorded in `unreadable` instead of being thrown. A real run does not catch rewrap errors here, so any failure propagates.
- The `found` tally is taken before any move, so it reflects the state before the run.
