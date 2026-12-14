---
source: tests/unit/scripts/contracts/image-upload-encoding.test.ts
source_sha256: 8825178371d2cd541e201c1a716a8d15ef17973ae8b6786ef1ba4792240b1841
context_sha256: 2da6e104e028acc19ca694f40d28fc55e235f4dd034146e9e8f1fbb3c0f282cb
generated_at: 2026-12-14T09:22:13.535343+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/contracts/image-upload-encoding.test.ts

## Purpose
Unit tests for `withImageUploadEncoding`, the post-bundle contract step that writes the root document's accepted upload types onto every multipart body containing an `imageUpload` part, then removes the root key. The tests use a minimal bundled document and check which bodies get stamped and what the step refuses, not real operations.

## Key elements
- `TYPES`: the happy-path root declaration, `x-image-upload-types: ['image/png', 'image/webp']`.
- `bundle(root)`: builds a stub `OpenApiDocument` (via `asStub`) with three multipart routes: `/refs` (POST, schema is a `$ref` to `WithImage`), `/inline` (PUT, inline schema with `imageUpload`), and `/plain` (POST, `$ref` to `WithoutImage`, which has no upload part). The `root` argument is spread in, so tests control the root key.
- `stamped(document)`: runs the step on the document and returns the same (mutated) document.
- `encodingOf(result, route, method)`: reads the `encoding` of an operation's `multipart/form-data` body.
- Test cases:
  - Stamps `imageUpload: { contentType: 'image/png, image/webp' }` (comma-separated) on `$ref` bodies and on inline bodies.
  - Leaves a multipart body with no `imageUpload` part unstamped (`encoding` is `undefined`).
  - Removes `x-image-upload-types` from the document after the step.
  - Throws an error mentioning `x-image-upload-types` when the root list is absent, empty, or contains non-strings (`it.each`).
  - Throws an error containing `no multipart body` when the document has multipart bodies but none carry an upload part.
  - Accepts a document with no multipart bodies at all (empty `paths`) and still drops the root key.

## Relationships
- `scripts/contracts/image-upload-encoding.ts`: the module under test, which exports `withImageUploadEncoding`.
- `scripts/contracts/openapi-document.ts`: supplies the `OpenApiDocument` type used for the stub documents and helper signatures (type-only import).
- `tests/support/stub.ts`: supplies `asStub`, imported via the `@tests/stub` alias, which casts partial literals to `OpenApiDocument`.

## Notes
- The step mutates the document in place, so `stamped` returns the same object it was given.
- The "no multipart body" failure and the "no multipart body at all" success are deliberately distinct. Multipart bodies with no upload part are an error, while a build with no upload route is allowed.
