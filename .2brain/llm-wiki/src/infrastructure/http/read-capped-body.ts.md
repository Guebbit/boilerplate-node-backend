---
source: src/infrastructure/http/read-capped-body.ts
source_sha256: 60ad6e27e007d52169b2cd6c3f819ef6fb39015635be2a88935dd5dde85a9bf0
context_sha256: edcf82e42145e6caa456ba779236be753ff5f43c027e5c5048407f34f71cb349
generated_at: 2026-12-29T06:07:18.097098+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/read-capped-body.ts

## Purpose
Reads responses from third-party services without trusting their size. `response.json()` and `response.text()` buffer whatever arrives, so a compromised, misconfigured or redirected provider could make the process hold gigabytes before parsing. The helpers here stop reading once a byte cap is exceeded. They are meant to be used beside `redirect: 'error'`.

## Key elements
- `DEFAULT_BODY_CAP_BYTES`: the shared cap, 1 MiB (1,048,576). Typical OAuth token answers, user records and breached-password ranges are only kilobytes.
- `readCappedBytes(stream, maxBytes)`: collects any `AsyncIterable<unknown>` into a `Buffer`. Fetch bodies and `IncomingMessage` are both async-iterable, so both work. It throws a `TypeError` if a chunk is not a `Uint8Array`. It throws an `Error` as soon as the running size exceeds `maxBytes`. Leaving the loop early cancels or destroys the stream.
- `readCappedText(response, maxBytes)`: reads `response.body` through `readCappedBytes` and decodes it as UTF-8. A null body (for example 204 or HEAD) resolves to `''`.
- `readCappedJson(response, maxBytes)`: runs `readCappedText`, then `JSON.parse`. It returns `unknown`, so the caller must narrow the result. It throws if the body is too long or is not JSON.

## Relationships
- Callers that read an outbound answer: `turnstile.ts` (antibot siteverify), `remote-image.ts`, `oauth/providers/client.ts` and `github.ts` (OAuth providers), `breached-passwords/index.ts` (range lookup), and `analytics/posthog.ts` (person deletion). The module doc names all of these except `remote-image.ts`.
- `config/fields.ts` is also a neighbor. Nothing in this file shows how the two interact.
- Tests: `tests/unit/infrastructure/http/read-capped-body.test.ts` covers this file directly. `tests/unit/infrastructure/observability/analytics.test.ts` is a related neighbor.

## Notes
- The cap is checked on cumulative bytes as chunks arrive, so reading stops at the chunk that crosses the limit. It does not wait for the full body.
- Both errors are plain `Error` or `TypeError`, with no custom error class. Callers must catch them themselves.
- The `maxBytes` check is a strict `>`, so a body of exactly `maxBytes` is accepted.
