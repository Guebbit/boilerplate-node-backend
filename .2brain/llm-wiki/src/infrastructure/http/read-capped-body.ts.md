---
source: src/infrastructure/http/read-capped-body.ts
source_sha256: 3b1f7fc6c70267b6037b96dfdacdcd0ef766e1141d69ce223d4e802e92eca976
context_sha256: 7f4d485a3cf3a2ba68feedfd6accfc3bd28b8ae0c879486bb2732638fc7d33b6
generated_at: 2026-12-14T07:53:47.033757+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/read-capped-body.ts

## Purpose
Reads the body of a third party's HTTP response without trusting its size. The built-in `Response` methods for reading JSON and text buffer everything that arrives, so a compromised, misconfigured or redirected provider could make the process hold gigabytes. The helpers here stop reading at a byte cap. They are meant to be used wherever the app calls out and reads the answer (OAuth providers, the breached-password range lookup, the antibot siteverify), always together with `redirect: 'error'`.

## Key elements
- `DEFAULT_BODY_CAP_BYTES`: the shared cap, 1 MiB (1,048,576 bytes).
- `readCappedBytes(stream, maxBytes)`: collects an `AsyncIterable<unknown>` into a `Buffer`.
  - It throws an `Error` as soon as the running total exceeds `maxBytes`.
  - It throws a `TypeError` if a chunk is not a `Uint8Array`.
  - Both a fetch body and an `IncomingMessage` are async-iterable, so both can be read through it.
  - Leaving the loop early cancels or destroys the stream.
- `readCappedText(response, maxBytes)`: reads `response.body` through `readCappedBytes` and decodes it as UTF-8. A response with no body (204, HEAD) returns `''`.
- `readCappedJson(response, maxBytes)`: runs `readCappedText`, then `JSON.parse`. It returns `unknown`, so the caller must narrow the result. It throws if the body is too long or is not JSON.

## Relationships
- `src/infrastructure/adapters/antibot-providers/turnstile.ts` and `src/infrastructure/adapters/remote-image.ts` are neighbors in the dependency graph. The file's header names the antibot siteverify as a caller. How each file uses these helpers is not shown here.
- `src/infrastructure/config/fields.ts` is a graph neighbor. This file does not import it, and the relationship is not visible here.
- `tests/unit/infrastructure/http/read-capped-body.test.ts` holds the unit tests.

## Notes
- The size check runs per chunk, after the chunk has arrived and been added to the running total. Memory use is therefore bounded by `maxBytes` plus at most one chunk.
- The cap is not read from config here. Callers pass `maxBytes` explicitly, and `DEFAULT_BODY_CAP_BYTES` is the value the doc comment says every caller uses.
