---
source: src/infrastructure/http/cookies.ts
source_sha256: 31d9abe2ec4c230cba55b3aa5d98ef8a71df50149759b95d7f6f90c62c58b8bd
context_sha256: ea2886b7441fbf6d256bda6660bf7f8674b86246e840e7ac5abfee230f043e09
generated_at: 2026-12-14T07:49:33.412552+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/cookies.ts

## Purpose
Provides a single helper for reading one named cookie from an incoming Express request. It is generic transport plumbing: deciding which cookie counts as a credential is left to callers (`@kernel/cookies` names the refresh token).

## Key elements
- `cookieOf(request, name)`: reads `request.cookies[name]` and returns it only if it is a string. Otherwise it returns `undefined`. The request parameter is typed `Pick<Request, 'cookies'>`, so any typed `Request<…>` a controller holds is accepted.

## Relationships
- `src/kernel/cookies.ts`: named in the module doc as where the refresh-token cookie is identified. This file only reads a cookie by name and does not import the kernel module.
- `tests/unit/infrastructure/http/cookies.test.ts`: the unit test for this helper.

## Notes
- cookie-parser turns a `j:`-prefixed cookie value into parsed JSON, so the value can be an object. `cookieOf` returns `undefined` for any non-string value, which keeps a parsed object from being treated as a credential.
- `request.cookies` is typed in a way that hides this, so the code widens it with a single `as Record<string, unknown>` cast before the `typeof` check.
- A missing cookie and a non-string cookie both return `undefined`, so callers cannot tell them apart.
