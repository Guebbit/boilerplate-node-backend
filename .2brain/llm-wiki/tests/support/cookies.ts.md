---
source: tests/support/cookies.ts
source_sha256: ec51512cab246be70205a8644bd24d721dcd0e01c7a50f71d11bc05f786d56b4
context_sha256: 91663ab97167d4abf7849f3a5082c113763e3b74177bed419ff2f35508a302cb
generated_at: 2026-12-14T13:25:00.675200+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/cookies.ts

## Purpose
Test helpers for reading `Set-Cookie` headers off supertest responses. Superagent types headers as a flat `Record<string, string>`, but Node returns `set-cookie` as an array (or a bare string when only one cookie is set). These helpers normalise both shapes so tests don't need casts.

## Key elements
- `setCookie(response, name)` — returns the full `Set-Cookie` directive string for the cookie named `name` (matched by `name=` prefix), or `undefined` if the response set none by that name.
- `cookieValue(cookie)` — extracts the value between the first `=` and the first `;` from a `Cookie` header or `Set-Cookie` line, and URL-decodes it with `decodeURIComponent`.
- `cookieHeader(response, ...names)` — builds a single `Cookie` request header (`name=value; name2=value2`) from the named cookies a response set, so a follow-up request can carry them. Each directive is cut at the first `;`, which drops the attributes (flags). Throws `Error('Response set no "<name>" cookie')` if any requested cookie is missing.

## Relationships
Imported by the account module's tests, which use it to inspect cookies set by responses and to replay them on later requests:
- Contract tests: `api.contract.test.ts`, `login-paths.contract.test.ts`, `oauth.contract.test.ts`, `session-view.contract.test.ts`, and the shared `support.ts` beside them.
- Integration tests: `auth-races`, `cookie-hardening`, `delete-account`, `device-cookie-budget`, `idle-timeout`, `link-crash-window`, `login-restore`, `oauth-links`, `oauth-provider-route`, and `revocation-causes`.

All of these are under `src/modules/account/tests/`.

## Notes
- `response` is typed structurally as `{ headers: Record<string, unknown> }`, so any supertest response fits.
- `cookieHeader` throws on a missing cookie by design. A missing name is treated as a caller bug, not an empty result.
- `setCookie` matches by `name=` prefix, so a name like `sid` won't match `sid2=`.
- `cookieValue` decodes the value but does not strip quotes.
