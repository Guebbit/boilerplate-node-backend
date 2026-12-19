---
source: src/infrastructure/runtime/busy.ts
generated_at: 2026-12-19T06:14:44.974287+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/runtime/busy.ts

## Purpose
Defines `ServiceBusyError`, the single error used when the server is at its limit and won't queue more work because a bounded queue is full. It is meant to be answered as a 503 with a `Retry-After` hint. This is the same answer given for an unreachable dependency or a query killed at its time limit. The server is temporarily unable. The request itself is not refused (RFC 9110 §15.6.4).

## Key elements
- `ServiceBusyError` (exported class, extends `Error`): signals that a bounded queue was full, nothing was started, and the same request may succeed shortly.
  - Constructor takes a `message` that names what was full, for the log line.
  - Sets `name` to `'ServiceBusyError'`.

## Relationships
- `src/infrastructure/http/errors.ts`: the module doc points to `http/errors.ts#isInfrastructureError` as the place where this kind of "server temporarily unable" condition is answered as a 503. This file has no imports, so the HTTP layer can recognise the error without either side importing the other.
- `tests/unit/infrastructure/http/errors.test.ts`: the HTTP errors unit test is a graph neighbor. The file itself shows no direct link.

## Notes
- It lives under `runtime/` so that an adapter can throw it and the HTTP layer can recognise it, with neither importing the other.
- The class carries no extra fields. It has no retry delay or status code. Mapping to 503 and `Retry-After` happens elsewhere.
