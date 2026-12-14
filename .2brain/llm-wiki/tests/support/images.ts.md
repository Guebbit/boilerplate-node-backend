---
source: tests/support/images.ts
source_sha256: 4274c1a8b033709a791f44c8fc13301b8b2154a13ed3cd7ac088870bcbe06dd7
context_sha256: 476652d331de54b81e794a15d6c7d3122fc77c048b9e9509bb13f8fac346e64d
generated_at: 2026-12-14T08:48:35.599208+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/images.ts

## Purpose
Image fixtures for test suites that upload through the real pipeline. It supplies a valid PNG buffer and the path of the directory the app serves files from, so tests can upload and inspect files without hand-rolling either.

## Key elements
- `decodablePng(): Promise<Buffer>` — uses `sharp` to encode a 4x4 RGB PNG (solid colour `{r:10, g:20, b:30}`). It is genuinely decodable, unlike a stub of random bytes.
- `publicDirectory(): string` — returns `path.resolve(currentEnvironment().NODE_PUBLIC_PATH!)`, the directory the app serves files from.

## Relationships
- Imports `currentEnvironment` from `src/infrastructure/config/store.ts` to read `NODE_PUBLIC_PATH`.
- Used by the upload and image test suites among the graph neighbors: `tests/integration/image-acl.test.ts`, `upload-claim.test.ts`, `upload-security.test.ts`, and `src/modules/notes/tests/contract/api.contract.test.ts`.

## Notes
- With no broker, an upload is digested inline and `sharp` must decode it. A random-byte stub would be refused, which is why a real PNG is needed.
- `decodablePng` is cheap, so the file's comment says suites should call it in `beforeAll` instead of caching it.
- The `!` in `publicDirectory` is a type narrowing only. According to the file's comment, `tests/support/setup-file-sandbox.ts` assigns `NODE_PUBLIC_PATH` before any test file's top-level code runs, so it is never actually unset.
