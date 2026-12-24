---
source: tests/support/stub.ts
source_sha256: b1ce61d368e410e5b9925e56a92bc7b098fa7901dedd5dac874872a790080ea2
context_sha256: 2aec3c4826be5421e56b2b28b6c43d77e2c92ae32eb6bd3cde5616cc6bc07f0f
generated_at: 2026-12-24T04:34:46.647368+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/stub.ts

## Purpose
Provides `asStub`, the single sanctioned cast for hand-built test stubs. Stubs of framework types such as `Request`, `Response`, or Mongoose's `CastError` can't structurally satisfy those types, so some cast is unavoidable. This file centralizes it behind a searchable name instead of letting `as unknown as T` spread through every suite.

## Key elements
- `asStub<T extends object>(value: unknown): T` — returns `value` cast to `T`. The caller supplies `T` explicitly, e.g. `asStub<Request>(stub)`. It does no runtime work or validation.

## Relationships
The listed neighbors are tests under `src/modules/notes/tests/`, `tests/cross-cutting/` and `tests/integration/`. They sit next to this file in the dependency graph, which is consistent with them importing `asStub` to build `Request`/`Response`-style stubs. `tests/support/contract-data.ts` is another shared helper in `tests/support/`. The file's content shows no direct interaction between the two.

## Notes
- The `no-restricted-syntax` ESLint rule bans the inline double cast everywhere. This file is the only place the conversion happens.
- A `@typescript-eslint/no-unnecessary-type-parameters` disable is intentional. `T` appears only in the return type because it is the call site's declaration.
- Because the cast is unchecked, a wrong stub shape fails at runtime in the test. It does not fail at compile time.
