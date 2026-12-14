---
source: tests/support/response.ts
source_sha256: c58a0c14381ef8f80f601387a459b44a9e83ac9caeaf2ea43172c127c2f7d280
context_sha256: 8f5e477c505c72ea6581795c7d94362056ed34281c210f05ef1c950b73904ae3
generated_at: 2026-12-14T08:50:12.318076+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/response.ts

## Purpose
Test helpers that narrow a service result of type `ResponseSuccess<T> | ResponseReject` to one arm without an inline `as` cast at each call site. Each helper asserts the arm first, so a response that took the wrong branch fails with "expected success/reject" on its own line, rather than as an `undefined` property read later.

## Key elements
- `asReject(response)`: asserts `response.success` is `false` via `expect`, then returns the value typed as `ResponseReject`.
- `asSuccess<T>(response)`: asserts `response.success` is `true` via `expect`, then returns the value typed as `ResponseSuccess<T>`. Its `data` is already required on that type.

## Relationships
- Imports the `ResponseSuccess` and `ResponseReject` types (type-only) from `src/infrastructure/http/response.ts`, which defines the union being narrowed.
- Used by the notes integration tests, `src/modules/notes/tests/integration/service.test.ts` and `capabilities.test.ts`, to narrow service results before asserting on them.

## Notes
- It relies on the global `expect` (Jest/Vitest-style) and has no import for it, so it only works inside a test runtime.
- The narrowing still uses a cast internally. The safety comes from the preceding runtime assertion, not from the type system.
