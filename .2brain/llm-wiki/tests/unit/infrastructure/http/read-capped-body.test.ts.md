---
source: tests/unit/infrastructure/http/read-capped-body.test.ts
source_sha256: 8fb8cefb88138dc71efd982d2cd899124dd90bbe552f964cbcf8af1c8c71c4d6
context_sha256: ad9f20c2f1486b23ea77419245ef6eb7502edada42ce74bc9d053220d8e95ab0
generated_at: 2026-12-14T09:07:59.716732+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/read-capped-body.test.ts

## Purpose
Unit tests for `readCappedText` and `readCappedJson` from `@infrastructure/http/read-capped-body`. They check that a third party's response body is read up to a byte cap and never past it: bodies within the cap come back whole, bodies over it are refused with their stream canceled rather than drained, and a non-JSON body surfaces as an error.

## Key elements
- `chunked(...chunks)` — local helper that builds a `Response` whose `ReadableStream` body yields one encoded chunk per read.
- `describe('readCappedText')` cases:
  - Joins multiple chunks into one string when under the cap.
  - Accepts a body of exactly the cap.
  - Rejects a body one byte over with an error matching `/longer than 5 bytes/`.
  - Rejects a body that crosses the cap across chunks. A pull-counting stream verifies the read is canceled early: with a 25-byte cap and 10-byte chunks, fewer than 10 pulls happen, against the 50+ an unbounded read would make.
  - Counts bytes, not characters: `'日本語'` (3 characters, 9 bytes) fails at cap 8 and passes at cap 9.
  - Returns `''` for a bodiless `Response(null, { status: 204 })`.
- `describe('readCappedJson')` cases:
  - Parses a body under the cap, including one split across chunks.
  - Rejects an over-cap body with `/longer than/` before any parsing.
  - Rejects non-JSON (`<html>`) with a `SyntaxError`.

## Relationships
- Tests the two exports of `src/infrastructure/http/read-capped-body.ts`, imported through the `@infrastructure` path alias. It uses only that module and the standard `Response`/`ReadableStream` APIs, with no mocks.

## Notes
- The cancellation test asserts a loose bound (`pulled < 10`), not an exact pull count.
- `describe`, `it` and `expect` are used without imports, so they come from global test-runner configuration.
