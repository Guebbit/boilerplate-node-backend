---
source: tests/contract/upload-types.test.ts
source_sha256: 9b3760041d574372f1666c737c96b35f745dfb40a283c60e1224f557365a1b7f
context_sha256: 3e63bb99b210cb2bc9b376744b9a3ccc5e0d14f37399dbfaca24c5fbc506c38a
generated_at: 2026-12-24T04:30:32.160359+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/contract/upload-types.test.ts

## Purpose
A contract test that checks the published `openapi.yaml` and the generated `ACCEPTED_UPLOAD_TYPES` list (from `@api/upload-types`) agree on which image upload types are accepted. The generated list is what `fileFilter` and the frontend read. Every multipart body with an `imageUpload` part must declare that same list in `encoding.imageUpload.contentType`.

## Key elements
- `Spec` (interface): the minimal slice of the OpenAPI document the test reads. It covers `paths` → verb → `requestBody.content[...].encoding[...].contentType`.
- `uploadEncodings()`: reads and parses `../../openapi.yaml` with `yaml`. It walks every path and method and keeps those with a `multipart/form-data` request body that has an `encoding`. For each one it returns `["METHOD /route", imageUpload contentType]`.
- `describe('upload types in the contract')`:
  - A parameterised `it.each` test, run once per multipart operation. It splits `contentType` on commas, trims each entry, and expects the result to equal `[...ACCEPTED_UPLOAD_TYPES]`, in the same order.
  - `'lists canonical types only'` pins `ACCEPTED_UPLOAD_TYPES` to exactly `['image/png', 'image/jpeg', 'image/webp']`.

## Relationships
- Imports `ACCEPTED_UPLOAD_TYPES` from `@api/upload-types`, the generated list under test.
- `tests/cross-cutting/contract-error-declarations.test.ts` is a graph neighbor. Nothing in this file's content imports or calls it, so the link is not visible here.

## Notes
- The test is data-driven. A new multipart operation with an `encoding` is picked up automatically.
- Operations whose `multipart/form-data` body has no `encoding` are skipped. If an operation has an `encoding` but no `imageUpload` entry, its `contentType` is `undefined` and that case fails.
- If `openapi.yaml` has no matching multipart operations, `it.each` gets an empty table, so no per-operation tests are generated. Jest and Vitest handle an empty table differently, and the file doesn't guard against it.
- Order matters: the contract's comma-separated list must match the array order exactly.
