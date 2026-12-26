---
source: src/infrastructure/runtime/busy.ts
source_sha256: c43241ebb9d0f998683457c63e8c019f7b0d2023575e233d6a3cbf7b9350c032
context_sha256: 9c5f3f4c1b7cb963fbca01a62352d641aeb37c8b817a9eeeb4546b00e5000f7c
generated_at: 2026-12-24T23:46:26.095902+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/runtime/busy.ts

## Purpose
Defines `ServiceBusyError`, the single error for "the server is working at its limit and will not queue this request", which happens when a bounded queue is full. It is answered as a 503 with a `Retry-After` hint, the same response as an unreachable dependency or a query killed at its time limit. The server is temporarily unable. The request itself is not refused (RFC 9110 §15.6.4). The file sits under `runtime/` so an adapter can throw the error and the HTTP layer can recognise it without either importing the other.

## Key elements
- `ServiceBusyError` extends `Error`. Its constructor takes a `message` that names what was full, for the log line. It sets `name` to `'ServiceBusyError'`. Its meaning is that nothing was started and the same request may succeed shortly.

## Relationships
- `src/infrastructure/http/errors.ts`: the module doc names `http/errors.ts#isInfrastructureError` as the place where the 503 / `Retry-After` answer is shared with other infrastructure failures. This file has no imports, so it does not depend on the HTTP layer.
- `tests/unit/infrastructure/http/errors.test.ts`: it is a graph neighbour, and it is presumably where the HTTP error mapping is tested. The file content does not show how it uses this error.

## Notes
- The error carries no status code or retry value. The 503 and `Retry-After` mapping happens elsewhere.
- Throw it only when nothing was started. The doc defines it as "nothing was started, and the same request may succeed shortly".
