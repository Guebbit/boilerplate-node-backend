---
source: src/infrastructure/runtime/busy.ts
source_sha256: c43241ebb9d0f998683457c63e8c019f7b0d2023575e233d6a3cbf7b9350c032
context_sha256: 9c5f3f4c1b7cb963fbca01a62352d641aeb37c8b817a9eeeb4546b00e5000f7c
generated_at: 2026-12-14T08:03:00.065001+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/runtime/busy.ts

## Purpose
Defines `ServiceBusyError`, the single error for "the server is at its limit and will not queue this request", meaning a bounded queue is full. It is meant to be answered as a 503 with a `Retry-After` hint, the same as an unreachable dependency or a query killed at its time limit. The server is temporarily unable to serve the request; the request itself is not refused (RFC 9110 §15.6.4).

## Key elements
- `ServiceBusyError` extends `Error` and sets `name` to `'ServiceBusyError'`.
  - Its constructor takes a single `message`, which should name what was full so it can go in the log line.
  - It means nothing was started and the same request may succeed shortly.

## Relationships
- `src/infrastructure/http/errors.ts`: the module doc says the 503 mapping sits alongside `isInfrastructureError` in that file. The HTTP layer recognises this error without importing the adapter that throws it.
- `tests/unit/infrastructure/http/errors.test.ts`: tests for the HTTP errors module. This file's content does not show what they cover.

## Notes
- The file lives under `runtime/` so an adapter can throw the error and the HTTP layer can recognise it without either importing the other.
- The class carries no status code or retry-after value. Per the module doc, the HTTP layer supplies the 503 and `Retry-After`.
