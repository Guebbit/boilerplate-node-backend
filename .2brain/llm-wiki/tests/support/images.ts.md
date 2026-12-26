---
source: tests/support/images.ts
source_sha256: 4274c1a8b033709a791f44c8fc13301b8b2154a13ed3cd7ac088870bcbe06dd7
context_sha256: e07d44d14f49f31d099dadffe2cbdfb0de70c489dc8fcf4bb40102163f8dbe32
generated_at: 2026-12-25T00:52:55.073266+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/images.ts

## Purpose
Image fixtures for test suites that upload files through the real pipeline. It supplies a valid PNG buffer and the directory the app serves files from, so tests don't need to hand-roll either.

## Key elements
- `decodablePng()` returns a `Promise<Buffer>` holding a real 4x4 RGB PNG (solid color `{r:10, g:20, b:30}`), generated with `sharp`.
- `publicDirectory()` returns the absolute path (`path.resolve`) of `NODE_PUBLIC_PATH`, read from `currentEnvironment()`.

## Relationships
- Imports `currentEnvironment` from `src/infrastructure/config/store.ts` to read `NODE_PUBLIC_PATH`.
- The neighbor test files are the likely consumers: `tests/integration/image-acl.test.ts`, `tests/integration/upload-claim.test.ts` and `tests/integration/upload-security.test.ts`, plus `src/modules/notes/tests/contract/api.contract.test.ts` and `src/modules/personal-tokens/tests/integration/personal-token-routes.test.ts`. Their sources aren't shown here, so how each one uses the fixtures isn't confirmed.

## Notes
- With no broker, uploads are digested inline and `sharp` has to decode them. A stub of random bytes would be refused, which is why the PNG is real.
- The PNG is cheap to encode (4x4). Suites are meant to call `decodablePng()` in `beforeAll` and not cache it.
- `publicDirectory()` uses a non-null assertion (`!`) on `NODE_PUBLIC_PATH`. A file-sandbox setup script (`tests/support/setup-file-sandbox.ts`, named in a comment) assigns it before any test file's top-level code runs, so it is never actually unset. The compiler can't see that.
