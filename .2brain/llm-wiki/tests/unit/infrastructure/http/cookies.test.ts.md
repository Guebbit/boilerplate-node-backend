---
source: tests/unit/infrastructure/http/cookies.test.ts
source_sha256: 1fd364251fb1e034afec5beb5436bcc373eac91666293c332ba277bffd68f962
context_sha256: 1e0815501e8444e91383c09256dfdebc62a86f6f44a3cb596e05c308afed854e
generated_at: 2026-12-14T13:45:52.198019+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/cookies.test.ts

## Purpose
Unit tests for `cookieOf`, the helper that reads a single named cookie from a request. The tests pin down two behaviors: it returns the cookie's value when present, and `undefined` when the cookie was never set.

## Key elements
- `describe('cookieOf')`: the only test suite in the file.
  - `returns the named cookie`: passes `{ cookies: { jwt: 'abc', other: 'x' } }` with the name `'jwt'` and expects `'abc'`. The other cookie shows that lookup is by name.
  - `returns undefined for a cookie that was never set`: passes `{ cookies: { other: 'x' } }` with the name `'jwt'` and expects `undefined`.

## Relationships
- Imports `cookieOf` from `@infrastructure/http/cookies`, which resolves to `src/infrastructure/http/cookies.ts`. That module is the only code under test.

## Notes
- The tests use plain object literals of the form `{ cookies: {...} }` as the request, so no real HTTP request or framework object is needed. This suggests `cookieOf` only reads a `cookies` map from its first argument.
- The tests use the global `describe`, `it` and `expect`, with no imports for them, so a test runner that provides these globals (Jest or Vitest with globals enabled) is assumed.
