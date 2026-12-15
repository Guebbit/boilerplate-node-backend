---
source: src/infrastructure/runtime/busy.ts
generated_at: 2026-12-14T10:54:41.740560+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/runtime/busy.ts

## Purpose
Defines `ServiceBusyError`, the single error type for "the server is working at its limit and will not queue this request", meaning a bounded queue is full. It is meant to be answered as a 503 with a `Retry-After` hint. That is the same answer given for an unreachable dependency or a query killed at its time limit. The server is temporarily unable to serve the request, but the request itself is not refused (RFC 9110 §15.6.4).

## Key elements
- `ServiceBusyError` (exported class, extends `Error`):
  - The constructor takes one `message` argument that names what was full, for the log line.
  - It sets `name` to `'ServiceBusyError'`.
  - Its meaning is that nothing was started and the same request may succeed shortly.

## Relationships
- `src/infrastructure/http/errors.ts`: the module doc points to `http/errors.ts#isInfrastructureError` as the place where the 503 answer is shared with other infrastructure failures. The HTTP layer recognises this error type there. This file does not import from the HTTP layer.
- `tests/unit/infrastructure/http/errors.test.ts`: a related test file for the HTTP errors module. The file content does not show how it uses this error.

## Notes
- The file sits under `runtime/` so that an adapter can throw the error and the HTTP layer can recognise it, with neither importing the other.
- The class carries no status code or retry value of its own. The 503 and `Retry-After` mapping is described as happening on the HTTP side.
