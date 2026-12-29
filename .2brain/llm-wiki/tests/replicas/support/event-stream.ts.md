---
source: tests/replicas/support/event-stream.ts
source_sha256: 9ddd0d8ee06fcee73c9c91a42701e558e0817b5b07a8a79f992306fe51716477
context_sha256: c71e4099aa59bee9de60e524852dd1289fc9dae15282948d589f9808e58dd9f2
generated_at: 2026-12-29T06:42:00.644184+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/replicas/support/event-stream.ts

## Purpose
Test helper for the multi-copy (replicas) suite. It opens a Server-Sent Events stream on one specific copy of the app, keeps reading it as text, and lets a test wait for a named event. It uses plain `fetch` because the tests care about what a copy actually puts on the wire.

## Key elements
- **`HeldStream`** (interface): handle for an open stream.
  - `received()` returns everything received so far as one string.
  - `waitForEvent(event, timeoutMs)` resolves once a frame named `event` has arrived, or rejects after the timeout.
  - `close()` closes the connection.
- **`openEventStream(base, path, cookie)`**: sends a `fetch` to `${base}${path}` with the `Cookie` header and returns a `Promise<HeldStream>`.
  - It throws an `Error` if the response status isn't 200 or there is no body.
  - It starts a background read loop that decodes chunks and appends them to an internal text buffer.

## Relationships
- Imports `retryUntil` from `@tests/eventually` (`tests/support/eventually.ts`). `waitForEvent` uses it to poll the buffer every 50 ms until the timeout.
- The module doc points to `docs/build/replicas-testing.md#the-multi-copy-suite`.

## Notes
- `base` must be the URL of one copy. A stream is held by the copy that accepted it.
- `waitForEvent` only checks for the substring `event: <name>\n` in the accumulated text. It doesn't parse SSE frames. On timeout, the rejection message includes the text received so far.
- The read loop swallows read errors (`.catch(() => undefined)`). `close()` aborts the request and returns the read loop's promise, so it resolves cleanly after the abort.
