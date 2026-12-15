---
source: tests/unit/scripts/contracts/image-upload-encoding.test.ts
source_sha256: 8825178371d2cd541e201c1a716a8d15ef17973ae8b6786ef1ba4792240b1841
context_sha256: 2da6e104e028acc19ca694f40d28fc55e235f4dd034146e9e8f1fbb3c0f282cb
generated_at: 2026-12-14T14:07:41.713001+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/contracts/image-upload-encoding.test.ts

## Purpose

Unit tests for `withImageUploadEncoding`, the post-bundle step that takes the root `x-image-upload-types` list and writes it as a multipart `encoding.contentType` onto every multipart body that has an `imageUpload` part, then removes the root key. The tests use a minimal hand-built bundled document, since what matters is which bodies get stamped and what the step rejects, not any real operation.

## Key elements

- `TYPES` — the happy-path root list: `{ 'x-image-upload-types': ['image/png', 'image/webp'] }`.
- `bundle(root)` — builds a stub `OpenApiDocument` from the given root properties. It has three multipart routes:
  - `/refs` (POST): schema is a `$ref` to `WithImage`, which has an `imageUpload` property.
  - `/inline` (PUT): inline schema with an `imageUpload` property.
  - `/plain` (POST): `$ref` to `WithoutImage`, which has no `imageUpload` property.
- `stamped(document)` — runs the step in place and returns the document.
- `encodingOf(result, route, method)` — reads `multipart/form-data.encoding` from an operation's request body.
- Test cases in `describe('withImageUploadEncoding')`:
  - Stamps `imageUpload: { contentType: 'image/png, image/webp' }` (comma-separated) for both the `$ref` and inline cases.
  - Leaves the `/plain` body without `encoding`.
  - Removes `x-image-upload-types` from the document afterwards.
  - Throws an error mentioning `x-image-upload-types` when the root list is absent, empty, or not strings (`it.each`).
  - Throws `no multipart body` when multipart bodies exist but none carry an upload part.
  - Accepts a document with no multipart bodies at all (a build with no upload route) and still drops the root key.

## Relationships

- `scripts/contracts/image-upload-encoding.ts` — the module under test; provides `withImageUploadEncoding`.
- `scripts/contracts/openapi-document.ts` — supplies the `OpenApiDocument` type used for the stub documents and helper signatures (type-only import).
- `tests/support/stub.ts` — supplies `asStub`, imported via the `@tests/stub` alias, which casts the partial literal documents to `OpenApiDocument`.

## Notes

- The step mutates the document in place; the tests rely on that by calling `withImageUploadEncoding` and then inspecting the same object.
- The refusal tests pass the document directly to `withImageUploadEncoding` rather than through `stamped`, because they only assert that it throws.
- The "no multipart body at all" case is deliberately allowed, while "multipart bodies but none with an upload part" is an error.
