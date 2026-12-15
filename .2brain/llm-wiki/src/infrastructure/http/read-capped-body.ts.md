---
source: src/infrastructure/http/read-capped-body.ts
source_sha256: 3b1f7fc6c70267b6037b96dfdacdcd0ef766e1141d69ce223d4e802e92eca976
context_sha256: e131c65ac420ed51eedf12868ba74edd392bc064423178c02ae7dcaa4a704b46
generated_at: 2026-12-14T10:44:36.997122+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/read-capped-body.ts

## Purpose
Reads the body of a third party's HTTP answer without trusting its size. The built-in `Response` JSON and text readers buffer everything that arrives, so a compromised, misconfigured or redirected provider could make the process hold gigabytes before parsing. These helpers stop at a byte cap. They are meant to be used wherever the app calls out and reads the answer, always alongside `redirect: 'error'`.

## Key elements
- `DEFAULT_BODY_CAP_BYTES` — the shared cap, 1 MiB (1,048,576 bytes).
- `readCappedBytes(stream, maxBytes)` — consumes any `AsyncIterable<unknown>` (a fetch body or an `IncomingMessage`) into a `Buffer`. It throws a `TypeError` if a chunk is not a `Uint8Array`. It throws an `Error` as soon as the running total exceeds `maxBytes`. Leaving the loop early cancels or destroys the stream.
- `readCappedText(response, maxBytes)` — reads a `Response` through `readCappedBytes` and decodes it as UTF-8. A null body (e.g. 204, HEAD) returns `''`.
- `readCappedJson(response, maxBytes)` — `readCappedText` followed by `JSON.parse`. It returns `unknown`, so the caller must narrow the result. It throws if the body is too long or is not JSON.

## Relationships
- Callers named in the module doc: OAuth providers (`src/modules/account/oauth/providers/client.ts`, `github.ts`), the breached-password range lookup (`src/modules/account/services/breached-passwords/index.ts`), and the antibot siteverify (`src/infrastructure/adapters/antibot-providers/turnstile.ts`).
- `src/infrastructure/adapters/remote-image.ts` and `src/infrastructure/config/fields.ts` are also graph neighbors of this file. The file itself does not show how they use it.
- `tests/unit/infrastructure/http/read-capped-body.test.ts` is the unit test for these helpers.

## Notes
- The cap is checked on cumulative size per chunk, so an oversized body is rejected without reading the rest of it.
- Neither text helper handles a non-UTF-8 charset. The decode is always UTF-8.
- `readCappedJson` does not catch the `JSON.parse` error, so malformed JSON surfaces as the raw parse error.
