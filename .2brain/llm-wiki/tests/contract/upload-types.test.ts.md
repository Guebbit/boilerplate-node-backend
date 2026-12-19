---
source: tests/contract/upload-types.test.ts
generated_at: 2026-12-19T04:41:44.574304+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/contract/upload-types.test.ts

## Purpose
A contract test that checks the published OpenAPI spec and the generated `ACCEPTED_UPLOAD_TYPES` constant agree on which image upload types are accepted. The constant is what `fileFilter` and the frontend read, so this test stops the spec and the generated list from drifting apart.

## Key elements
- `Spec` (interface): a minimal typing of the parts of the parsed OpenAPI document this file reads, which is `paths` → verb → `requestBody.content[...].encoding[...].contentType`.
- `uploadEncodings()`: reads and parses the OpenAPI spec with `yaml`. The path is `../../openapi.yaml`, resolved from `__dirname`. For every operation that has a `multipart/form-data` body with an `encoding`, it returns `["<METHOD> <route>", encoding.imageUpload?.contentType]`.
- Test `'%s accepts exactly the generated list'`: runs once per upload operation (`it.each`). It splits `contentType` on commas, trims each entry, and expects the result to equal `[...ACCEPTED_UPLOAD_TYPES]`, in the same order.
- Test `'lists canonical types only'`: expects `ACCEPTED_UPLOAD_TYPES` to equal `['image/png', 'image/jpeg', 'image/webp']`.

## Relationships
- Imports `ACCEPTED_UPLOAD_TYPES` from `@api/upload-types`, the generated list under test.
- The neighbor `tests/cross-cutting/contract-error-declarations.test.ts` is another test that checks the contract. Nothing in this file calls it directly.

## Notes
- Operations are discovered from the spec, so a new multipart endpoint is checked automatically.
- A multipart operation with no `imageUpload` encoding or no `contentType` produces `undefined`. Its test then fails, because `undefined` does not equal the list.
- The comparison is order-sensitive.
- If the spec contains no multipart operations, `it.each` gets an empty table, and only the canonical-types test remains.
