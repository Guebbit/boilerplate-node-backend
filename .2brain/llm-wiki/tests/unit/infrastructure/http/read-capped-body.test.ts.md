---
source: tests/unit/infrastructure/http/read-capped-body.test.ts
source_sha256: 8fb8cefb88138dc71efd982d2cd899124dd90bbe552f964cbcf8af1c8c71c4d6
context_sha256: ad9f20c2f1486b23ea77419245ef6eb7502edada42ce74bc9d053220d8e95ab0
generated_at: 2026-12-14T13:51:08.982974+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/read-capped-body.test.ts

## Purpose
Unit tests for `readCappedText` and `readCappedJson`. They check that a third party's HTTP response body is read only up to a byte cap and never past it. Bodies at or under the cap come back whole. A body over the cap is refused, and its stream is canceled instead of drained. A body that isn't valid JSON reads as an error, not as empty.

## Key elements
- `chunked(...chunks)`: test helper that builds a `Response` whose body is a `ReadableStream` emitting one encoded chunk per read.
- `describe('readCappedText')`:
  - Joins a multi-chunk body under the cap (`'hello world'`).
  - Accepts a body of exactly the cap and rejects one a byte over, with an error matching `/longer than N bytes/`.
  - Checks early cancellation with a pull-based stream that would otherwise supply more than 50 chunks. With a cap of 25, fewer than 10 pulls must happen.
  - Counts bytes, not characters. `'日本語'` is 9 bytes, so it fails at cap 8 and passes at cap 9.
  - Reads a bodiless `204` response as `''`.
- `describe('readCappedJson')`:
  - Parses a JSON body split across chunks under the cap.
  - Rejects an over-cap body with `/longer than/` before parsing, using a body that is valid JSON.
  - Rejects non-JSON input (`'<html>'`) with a `SyntaxError`.

## Relationships
Tests the two exports `readCappedJson` and `readCappedText` from `src/infrastructure/http/read-capped-body.ts`, imported through the `@infrastructure/http/read-capped-body` alias. It uses no other project modules.

## Notes
- The test uses the global `describe`/`it`/`expect`, with no imports from a test framework.
- The "without reading the rest" check relies on the pull count staying below a threshold (`< 10`). It is not an exact count.
