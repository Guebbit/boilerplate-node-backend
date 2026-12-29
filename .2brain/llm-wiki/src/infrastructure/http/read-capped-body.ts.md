---
source: src/infrastructure/http/read-capped-body.ts
source_sha256: 60ad6e27e007d52169b2cd6c3f819ef6fb39015635be2a88935dd5dde85a9bf0
context_sha256: 210cc63ed61217ef9cc797a1621251d8e52c2214a2ed107ad7c0d08006f16269
generated_at: 2026-12-29T05:19:03.557938+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/read-capped-body.ts

## Purpose
Reads responses from third-party services without trusting their size. `response.json()` and `response.text()` buffer whatever arrives, so a compromised, misconfigured or redirected provider could make the process hold gigabytes before parsing. These helpers stop reading once a byte cap is exceeded. The module doc says they are used wherever the app calls out and reads the answer (OAuth providers, the breached-password range lookup, the antibot siteverify, PostHog person deletion), always alongside `redirect: 'error'`.

## Key elements
- `DEFAULT_BODY_CAP_BYTES`: the shared cap, 1 MiB (1,048,576). It is sized for answers that are kilobytes in practice.
- `readCappedBytes(stream, maxBytes)`: collects an `AsyncIterable<unknown>` into a `Buffer`. It throws a `TypeError` if a chunk is not a `Uint8Array`. It throws an `Error` as soon as the running size exceeds `maxBytes`. Leaving the loop early cancels or destroys the stream. It accepts both fetch bodies and `IncomingMessage`.
- `readCappedText(response, maxBytes)`: reads a `Response` body as UTF-8 text through `readCappedBytes`. A null body (204, HEAD) resolves to `''`.
- `readCappedJson(response, maxBytes)`: calls `readCappedText`, then `JSON.parse`. It returns `unknown`, so callers must narrow the result. It throws if the body is too long or is not valid JSON.

## Relationships
- The module doc names several callers: OAuth providers, the breached-password lookup, the antibot siteverify, and PostHog person deletion. Of the graph neighbors, `antibot-providers/turnstile.ts`, `adapters/remote-image.ts` and `observability/analytics/posthog.ts` are the likely consumers. This file's content does not show which functions each one calls.
- `config/fields.ts` is a graph neighbor. The cap constant is the only size value defined here, and nothing in this file shows how the two are connected.
- `tests/unit/infrastructure/http/read-capped-body.test.ts` is the unit test for this module. `tests/unit/infrastructure/observability/analytics.test.ts` is related through the PostHog consumer.

## Notes
- The cap is enforced on bytes received, not on the `Content-Length` header. Nothing in this file reads headers.
- `readCappedJson` does no schema validation. It only parses.
- Because the check runs per chunk, an oversized body fails once the running size passes the cap, so the buffered data never exceeds `maxBytes` plus nothing: an over-cap chunk is rejected before being stored.
