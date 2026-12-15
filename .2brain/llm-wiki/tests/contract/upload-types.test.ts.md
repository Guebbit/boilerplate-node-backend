---
source: tests/contract/upload-types.test.ts
source_sha256: 9b3760041d574372f1666c737c96b35f745dfb40a283c60e1224f557365a1b7f
context_sha256: 3e63bb99b210cb2bc9b376744b9a3ccc5e0d14f37399dbfaca24c5fbc506c38a
generated_at: 2026-12-14T12:52:00.032619+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/contract/upload-types.test.ts

## Purpose
A contract test that checks the published OpenAPI spec (`src/modules/site/openapi.yaml`) and the generated `ACCEPTED_UPLOAD_TYPES` constant agree on which image types uploads accept. Every multipart operation that declares an `imageUpload` encoding must list exactly the generated types. The generated list is the one that `fileFilter` and the frontend read.

## Key elements
- `Spec` (interface): the minimal slice of the OpenAPI document this test reads. It covers `paths` → verb → `requestBody.content[mediaType].encoding[part].contentType`.
- `uploadEncodings()`: reads and parses the OpenAPI spec with `yaml`. It walks every path and method. For each operation whose `multipart/form-data` body has an `encoding`, it returns `["METHOD /route", encoding.imageUpload?.contentType]`.
- Test `'%s accepts exactly the generated list'`: runs once per operation from `uploadEncodings()` via `it.each`. It splits `contentType` on commas, trims each entry, and expects the result to equal `ACCEPTED_UPLOAD_TYPES`, in the same order.
- Test `'lists canonical types only'`: asserts `ACCEPTED_UPLOAD_TYPES` equals `['image/png', 'image/jpeg', 'image/webp']`.

## Relationships
- Imports `ACCEPTED_UPLOAD_TYPES` from `@api/upload-types`, the generated list of accepted types.
- Neighbor `tests/cross-cutting/contract-error-declarations.test.ts` is also a contract-level test. Nothing in this file's content imports or calls it.

## Notes
- An operation with a multipart body and an `encoding` but no `imageUpload` entry yields `contentType` `undefined`. The comparison then fails, so such an operation is flagged.
- Operations with no `multipart/form-data` encoding are skipped silently.
- If no operation has a multipart encoding, `it.each` gets an empty table, and no per-operation tests are generated from that call. Only the canonical-types test would then run.
- The second test pins the exact types and their order, so adding or reordering types means updating it.
