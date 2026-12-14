---
source: tests/integration/cookie-json-forgery.test.ts
source_sha256: e0d7d86dd330a2053ff05018e1a8b25b732aff2123b0e9f7db5574f20895b4b6
context_sha256: 427271a094bc6cbe435c518e1f856f7ca9b736610d9b73a6cc2984d2c198513d
generated_at: 2026-12-14T08:36:30.043832+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/cookie-json-forgery.test.ts

## Purpose
Integration test guarding against cookie-JSON forgery. `cookie-parser` turns a `j:`-prefixed cookie into parsed JSON, so a cookie like `<session cookie>=j:{"$ne":null}` could reach a controller as an object. If that object reached a Mongo filter or a string method, the request would answer 500. The test checks that reading the session cookie yields a string or nothing, never an object.

## Key elements
- **`app`**: a bare Express app with `cookieParser()` mounted, as the real app has it. Its `GET /read` route responds `200` with `{ session: readSessionCookie(request) ?? null }`.
- **Test "is read as 'no session', not as an object"**: sends `SESSION_COOKIE=` followed by the URL-encoded `j:{"$ne":null}`. It expects status 200 and body `{ session: null }`.
- **Test "is still read as the string it is for an ordinary value"**: sends `SESSION_COOKIE=ses_abc`. It expects body `{ session: 'ses_abc' }`.

## Relationships
- Imports `readSessionCookie` and `SESSION_COOKIE` from `@kernel/cookies` (`src/kernel/cookies.ts`). The reader is the unit under test, and the cookie name constant is used to build the request header.
- Uses `supertest` to drive the app, and `cookie-parser` and `express` to build it.

## Notes
- The app is deliberately bare, with no sign-in module. Only the reader is under test, not the authentication flow.
- The malicious value is sent URL-encoded via `encodeURIComponent`.
- The second test is a regression guard. It ensures the hardening does not break reading ordinary cookie values.
