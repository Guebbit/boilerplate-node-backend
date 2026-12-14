---
source: tests/unit/infrastructure/http/cookies.test.ts
source_sha256: 1fd364251fb1e034afec5beb5436bcc373eac91666293c332ba277bffd68f962
context_sha256: 1e0815501e8444e91383c09256dfdebc62a86f6f44a3cb596e05c308afed854e
generated_at: 2026-12-14T09:03:28.147014+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/cookies.test.ts

## Purpose
Unit tests for `cookieOf`, the helper that reads a single named cookie off a request. They confirm it returns the cookie's value when present and `undefined` when it was never set.

## Key elements
- `describe('cookieOf')`: the single test suite, with two cases:
  - `returns the named cookie`: given `{ cookies: { jwt: 'abc', other: 'x' } }` and the name `'jwt'`, the result is `'abc'`.
  - `returns undefined for a cookie that was never set`: given `{ cookies: { other: 'x' } }` and the name `'jwt'`, the result is `undefined`.

## Relationships
- Imports `cookieOf` from `@infrastructure/http/cookies`, which resolves to `src/infrastructure/http/cookies.ts`. That module is the only thing under test.

## Notes
- The tests pass a minimal request-like object with only a `cookies` map. This suggests `cookieOf` reads just `request.cookies[name]`, though the implementation isn't shown here.
- Only these two cases are covered. Empty-string values and a missing `cookies` property are not tested.
