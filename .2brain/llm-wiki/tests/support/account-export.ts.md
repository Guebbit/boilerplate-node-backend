---
source: tests/support/account-export.ts
source_sha256: d20acc9b0087cb3a1eaf972c2f77160a3f103f97dc8cd54fb3867dc097595df4
context_sha256: 91d4ec15a8e1d5cf385dcbdb6a21de99c24271b09724236cc6d3323eeb654a29
generated_at: 2026-12-14T13:22:28.562790+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/account-export.ts

## Purpose
Test helper that drives the account data export the way a client does: request it, wait for the build, then download it. With no broker in a test run, the build runs inline after the `202`. "Waiting" is therefore the service's own settle hook rather than polling, and the download goes through the real route.

## Key elements
- `DownloadedExport` (interface): the result of a full request-and-download cycle.
  - `request`: `{ status, id, location }` from the `POST` answer. `location` is the response's `location` header and may be `undefined`.
  - `status`: the status of the `GET` download.
  - `data`: the downloaded document, typed as `Record<string, unknown>` (the sections of the export).
- `requestAndDownloadExport(bearer)`: takes the caller's `Authorization` header value and does the following:
  1. `POST /account/export` with that header.
  2. Reads `id` from the response body.
  3. Awaits `settleInlineExports()`.
  4. `GET /account/export/file` with the same header.
  5. Returns a `DownloadedExport`.

## Relationships
- `src/modules/account/services/export.ts`: provides `settleInlineExports`, which this helper awaits between the request and the download.
- `tests/support/http.ts`: provides `api()`, imported as `@tests/http`, which this helper uses to issue both HTTP calls.
- Likely consumers, from the graph (not shown in this file): `api.contract.test.ts`, `personal-data-export-isolation.test.ts`, `export-note-translations.test.ts` and `staff-reads.test.ts`.

## Notes
- It does not assert on statuses. Callers get both the `POST` and `GET` statuses back and must check them.
- The download is not polled. It relies on `settleInlineExports()` having completed the build, so it only works where exports run inline (no broker).
- `id` is cast from the `POST` body without validation, so a non-JSON or error response gives `undefined`.
