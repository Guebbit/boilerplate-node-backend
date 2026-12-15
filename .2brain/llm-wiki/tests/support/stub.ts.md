---
source: tests/support/stub.ts
source_sha256: b1ce61d368e410e5b9925e56a92bc7b098fa7901dedd5dac874872a790080ea2
context_sha256: 1837102931725e6299b37f357b0699d2995d4c86c9f0746668c3f503adb85334
generated_at: 2026-12-14T13:33:34.271649+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/stub.ts

## Purpose
Provides `asStub`, the single sanctioned cast for hand-built test stubs. Stubs of framework types such as `Request`, `Response`, or a Mongoose `CastError` can't structurally satisfy those types, so some cast is unavoidable. This file keeps the cast in one searchable place. Suites don't need to scatter `as unknown as T`.

## Key elements
- `asStub<T extends object>(value: unknown): T` converts any value to `T` with a plain `value as T`. The caller picks the target type, for example `asStub<Request>(stub)`.

## Relationships
The neighbors listed are the account module's test files: `factories.ts`, `strategy-doubles.ts`, and the unit and integration suites for cookies, device cookies, JWT and cookie strategies, sessions, the presenter, and rate limiting. All of them sit in the dependency graph around this helper. They are the kind of code that builds stub requests, responses, and doubles and needs this cast. The file itself imports nothing.

## Notes
- The ESLint rule `no-restricted-syntax` bans the inline double cast everywhere, so this file is the only place the conversion is allowed.
- The file disables `@typescript-eslint/no-unnecessary-type-parameters` on the declaration. The type parameter is the call site's declaration of what the stub stands in for.
- `asStub` does no runtime checking. If a stub is wrong, it is wrong inside the test that built it.
