---
source: tests/integration/cookie-json-forgery.test.ts
source_sha256: e0d7d86dd330a2053ff05018e1a8b25b732aff2123b0e9f7db5574f20895b4b6
context_sha256: 427271a094bc6cbe435c518e1f856f7ca9b736610d9b73a6cc2984d2c198513d
generated_at: 2026-12-14T13:07:09.503723+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/cookie-json-forgery.test.ts

## Purpose
Regression test guarding against NoSQL-style injection through `j:`-prefixed cookies. `cookie-parser` converts a cookie like `j:{"$ne":null}` into a parsed object. The test checks that `readSessionCookie` returns only a string or nothing, so an object never reaches a Mongo filter or a string method (which would answer 500).

## Key elements
- **`app`**: a bare Express app with `cookie-parser` mounted, as in the real app. It has no sign-in module, so only the reader is under test.
- **`GET /read`**: responds 200 with `{ session: readSessionCookie(request) ?? null }`.
- **Test: forged `j:` cookie**: sends `SESSION_COOKIE=j:{"$ne":null}` (URL-encoded). It expects status 200 and body `{ session: null }`.
- **Test: ordinary value**: sends `SESSION_COOKIE=ses_abc`. It expects `{ session: 'ses_abc' }`, so normal cookies still read as strings.

## Relationships
- Imports `readSessionCookie` and `SESSION_COOKIE` from `src/kernel/cookies.ts` (via the `@kernel/cookies` alias). `readSessionCookie` is the function under test, and `SESSION_COOKIE` supplies the cookie name used in requests.
- Uses `supertest` to drive the Express app in-process.

## Notes
- The forged value is sent through `encodeURIComponent`, so `cookie-parser` decodes it before applying its `j:` JSON parsing.
- The test covers only the reader's behavior. It does not exercise any real controller or database.
