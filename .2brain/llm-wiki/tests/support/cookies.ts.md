---
source: tests/support/cookies.ts
source_sha256: ec51512cab246be70205a8644bd24d721dcd0e01c7a50f71d11bc05f786d56b4
context_sha256: d97ced719081ce6a0579f7022ef212b393be9b11e88e1e75eff4542e4a8da6cc
generated_at: 2026-12-29T06:42:56.352425+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/cookies.ts

## Purpose
Test helpers for reading `Set-Cookie` headers off a supertest response. Node returns `set-cookie` as an array, or as a bare string when only one cookie was set, while superagent types headers as a flat `Record<string, string>`. These helpers normalise both shapes so tests don't need casts.

## Key elements
- `setCookie(response, name)` returns the full `Set-Cookie` directive string for the cookie called `name`, flags included. It returns `undefined` if the response set no cookie by that name. It matches on the `name=` prefix.
- `cookieValue(cookie)` returns the value between the first `=` and the first `;`, run through `decodeURIComponent`. It works on a `Cookie` header pair or a `Set-Cookie` line.
- `cookieHeader(response, ...names)` builds a single `Cookie` request header (`a=1; b=2`) from the named cookies the response set. Each directive is cut at the first `;`, so attributes are dropped. It throws `Error('Response set no "<name>" cookie')` if any requested cookie is missing.

## Relationships
The account module's tests import these helpers. They sit in the contract tests (`api`, `login-paths`, `oauth`, `session-view`, plus `contract/support.ts`), the shared helpers `factories.ts` and `federated.ts`, and the integration tests: `auth-races`, `cookie-hardening`, `delete-account`, `device-cookie-budget`, `held-requests`, `idle-timeout`, `link-crash-window` and `login-restore`. Typical uses are inspecting cookies a login or OAuth response set, and carrying session or device cookies into a follow-up request. The file has no imports of its own.

## Notes
- The `response` parameter is typed structurally as `{ headers: Record<string, unknown> }`, so any supertest response fits.
- `cookieHeader` throws on a missing cookie on purpose. The doc comment calls that a caller bug.
- `cookieValue` URL-decodes the value, so it can differ from the raw cookie text.
