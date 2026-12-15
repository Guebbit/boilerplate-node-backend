---
source: tests/support/images.ts
source_sha256: 4274c1a8b033709a791f44c8fc13301b8b2154a13ed3cd7ac088870bcbe06dd7
context_sha256: 476652d331de54b81e794a15d6c7d3122fc77c048b9e9509bb13f8fac346e64d
generated_at: 2026-12-14T13:27:31.880238+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/images.ts

## Purpose
Shared image fixtures for test suites that upload through the real pipeline. It supplies a valid PNG buffer and the path of the directory the app serves files from.

## Key elements
- `decodablePng(): Promise<Buffer>` — builds a 4x4 RGB PNG (solid color `{r:10, g:20, b:30}`) with `sharp`. It is a real, decodable image, because with no broker an upload is digested inline and `sharp` has to decode it. A stub of random bytes would be refused.
- `publicDirectory(): string` — returns `NODE_PUBLIC_PATH` from `currentEnvironment()` as an absolute path via `path.resolve`. This is the directory the app serves files from.

## Relationships
- Imports `currentEnvironment` from `src/infrastructure/config/store.ts` to read `NODE_PUBLIC_PATH`.
- The neighbor test files `tests/integration/image-acl.test.ts`, `upload-claim.test.ts` and `upload-security.test.ts` fit the "suites that upload through the real pipeline" use case. So does `src/modules/notes/tests/contract/api.contract.test.ts`. The file content doesn't show which helper each one calls.

## Notes
- The PNG is not cached. A 4x4 encode is cheap, so each suite is meant to call `decodablePng()` in `beforeAll`.
- `publicDirectory()` uses a non-null assertion (`!`) on `NODE_PUBLIC_PATH`. According to the file's comment, `tests/support/setup-file-sandbox.ts` assigns the value before any test file's top-level code runs, so it is never actually unset. The compiler can't see that.
- `publicDirectory()` relies on that sandbox setup having run.
