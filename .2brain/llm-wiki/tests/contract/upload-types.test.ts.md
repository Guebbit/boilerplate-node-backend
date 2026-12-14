---
source: tests/contract/upload-types.test.ts
generated_at: 2026-12-14T08:25:40.462659+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/contract/upload-types.test.ts

## Purpose
A contract test that checks the accepted image upload types declared in the published OpenAPI contract match the generated `ACCEPTED_UPLOAD_TYPES` constant (from `@api/upload-types`). Per the file's comments, `fileFilter` and the frontend read that constant, so this test keeps the published contract and the code in agreement.

## Key elements
- `Spec` (interface): the minimal slice of the OpenAPI document the test reads: `paths` → verb → operation → `requestBody.content[mediaType].encoding[part].contentType`.
- `uploadEncodings()`: reads and parses the `openapi.yaml` that the path `../../openapi.yaml` (relative to the test file) resolves to, using `yaml`, then walks every path and method. For each operation with a `multipart/form-data` body that has an `encoding`, it returns `["METHOD /route", encoding.imageUpload?.contentType]`.
- `describe('upload types in the contract')`:
  - `it.each(uploadEncodings())` — for each such operation, splits `contentType` on commas, trims each entry, and expects the result to equal `[...ACCEPTED_UPLOAD_TYPES]` exactly. Order matters.
  - `'lists canonical types only'` — expects `ACCEPTED_UPLOAD_TYPES` to equal `['image/png', 'image/jpeg', 'image/webp']`.

## Relationships
- Imports `ACCEPTED_UPLOAD_TYPES` from `@api/upload-types`.
- `tests/cross-cutting/contract-error-declarations.test.ts` is a related neighbor. This file shows no direct import or call between the two, so the link is only that both are contract checks.

## Notes
- Any multipart operation that has an `encoding` but no `imageUpload` entry gets `undefined` as `contentType`. The assertion then fails, because `undefined?.split(...)` is `undefined` and not the expected list.
- Operations without a multipart `encoding` are skipped, not failed.
- If the spec has no matching operations, `it.each` gets an empty array and the per-operation test generates no cases. Only the canonical-types test would then run.
- Changing the accepted types requires updating the contract, the generated list, and the hard-coded canonical list in the second test.
