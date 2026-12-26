---
source: tests/support/cookies.ts
source_sha256: ec51512cab246be70205a8644bd24d721dcd0e01c7a50f71d11bc05f786d56b4
context_sha256: 72855fb64054e00364c0312986f42a4176cd82d216fdfa1960db370242d0e50f
generated_at: 2026-12-25T00:51:31.477852+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/cookies.ts

## Purpose
Test helpers for reading `Set-Cookie` headers off a supertest response. Node returns `set-cookie` as an array, or as a bare string when only one cookie was set, while superagent types headers as a flat `Record<string, string>`. These helpers normalise both shapes so tests don't need casts.

## Key elements
- `setCookie(response, name)` returns the full `Set-Cookie` directive string for the cookie called `name`, or `undefined` if the response didn't set it. It matches on the `name=` prefix.
- `cookieValue(cookie)` returns the URL-decoded value, which is the text between the first `=` and the first `;`. It accepts a `Cookie` header or a `Set-Cookie` line, with or without attributes.
- `cookieHeader(response, ...names)` builds a single `Cookie` request header (`a=1; b=2`) from the named cookies a response set, so a follow-up request can carry them. Each directive is cut at its first `;`, which drops the attribute flags.

## Relationships
The account module's contract tests, integration tests and `factories.ts` are the graph neighbors listed for this file. Their import lines aren't visible here, so the specific functions each one uses aren't documented on this page. The file has no imports of its own. It only expects a response with a `headers` record, which is the shape a supertest response has.

## Notes
- `cookieHeader` throws `Error('Response set no "<name>" cookie')` if any requested cookie is missing. A missing cookie is treated as a caller bug and not skipped silently.
- `setCookie` returns only the first match, because it uses `find`.
- `cookieValue` runs `decodeURIComponent`, so it can throw on malformed percent-encoding.
- `cookieHeader` forwards the raw, still-encoded `name=value` pair without decoding it.
