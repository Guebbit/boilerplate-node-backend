---
source: src/kernel/cookies.ts
source_sha256: 8332519f523d35f920fe8827cf90c84c7ce3172feeeccab7c1401ef194c9cec8
context_sha256: 6c80ec4ec85f0aa9bea7efa2dffe384083fd97218f420e56a71cd8f576cafd20
generated_at: 2026-12-14T08:07:53.340359+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/cookies.ts

## Purpose
Defines the session cookie's name and the helpers for reading credentials off an incoming request: the session cookie and the `Authorization: Bearer` token. Per its module doc, the session cookie is a sign-in module's own credential, and also the SSE-only auth path in `src/kernel/middlewares/authorizations.ts`. Reading an arbitrary cookie is left to `@infrastructure/http/cookies`.

## Key elements
- `SESSION_COOKIE`: the session cookie's name, taken from `cookieData.session.name` (imported from `@infrastructure/http/cookies.generated`). One name serves both session modes: in `jwt` mode it carries the refresh token, in `cookie` mode the session id.
- `bearerOf(authorization)`: the single parser for a `Bearer` token. It matches `/^bearer +(\S+)$/i`, so the scheme is case-insensitive, and returns the token. It returns `undefined` if the header is absent or uses another scheme.
- `readSessionCookie(request)`: returns the session cookie from `request.cookies`, or `undefined`. It delegates to `cookieOf(request, SESSION_COOKIE)`.

## Relationships
- `src/infrastructure/http/cookies.ts`: provides `cookieOf`, the generic cookie reader that `readSessionCookie` wraps. This file adds only the session cookie's name.
- `src/kernel/middlewares/authorizations.ts`: the module doc names it as the home of the SSE-only cookie auth path. It is the guard that authenticates a request, so it is the consumer implied by the comments on `bearerOf` and the session cookie. The file itself does not show how it is used there.
- `tests/unit/kernel/bearer.test.ts`: unit tests for the bearer parsing, which is what `bearerOf` implements.
- `tests/integration/cookie-json-forgery.test.ts`: integration test on cookie handling. The file content does not show what it asserts.

## Notes
- The `__Host-` prefix makes browsers refuse the cookie unless it is `Secure`, has `Path=/` and has no `Domain`. A sibling subdomain therefore cannot set or overwrite it. The prefix is not applied in this file. The comment implies it comes from the generated `cookieData`.
- `bearerOf` is meant to be the only `Bearer` parser. The guard that authenticates a request and the logout that retires its credential must both read the header through it.
- `bearerOf` requires one or more spaces between the scheme and the token. The token must be non-whitespace with nothing trailing, so `Bearer a b` yields `undefined`.
