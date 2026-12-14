---
source: tests/unit/scripts/contracts/response-headers.test.ts
source_sha256: 7c39d7a7bd6d052d946de4487b93c8685aaae189c468155170c56f158ba067c2
context_sha256: e204cf7f896e61a1daed1304de9147a9f757c759144af8857c7f060cec130551
generated_at: 2026-12-14T09:23:39.521986+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/contracts/response-headers.test.ts

## Purpose
Unit tests for `withAppLevelHeaders` and `withIdempotentReplay`, the post-bundle steps that stamp response headers no operation declares by hand. The tests use small hand-built OpenAPI documents, since the behavior under test is the stamping rules, not any real operation.

## Key elements
- `HEADERS` — sample root map (`x-request-id` -> `RequestId`, `Cache-Control` -> `CacheControl`) used as the `x-app-level-headers` value.
- `bundle(root?)` — builds a minimal document with a plain read, a read with its own `Cache-Control`, a `$ref` 404, and a shared `NotFound` component. Passing `{}` as `root` omits the header map.
- `applied(step, document)` — runs a step, which mutates in place, and returns the document.
- `writes(created)` — builds a document with a keyed POST (`IdempotencyKeyHeader`) and a plain POST. Both point at shared `Conflict` and `TooManyRequests` responses.
- `REPLAYED` — the `$ref` to `#/components/headers/Idempotent-Replayed`.
- `describe('withAppLevelHeaders')` covers these rules:
  - Each root header is declared on every inline response and on every shared component response.
  - A header the response already declares is kept, matched case-insensitively. `$ref` responses are left untouched.
  - `ETag` is not added to `put`/`patch` responses, which get `headers: {}`. It is still added to `get`.
  - The `x-app-level-headers` root key is removed after use.
  - A document with no map throws an error matching `/x-app-level-headers/`.
- `describe('withIdempotentReplay')` covers these rules:
  - `Idempotent-Replayed` is added to every inline response of a keyed operation, keeping existing headers, and not to non-keyed operations.
  - A keyed `$ref` is repointed to a `<Name>Replayable` twin component that carries the header. A non-keyed `$ref` keeps the original, which is left unchanged.
  - A 429 is not stamped or cloned.
  - Twins are deep-cloned, so their `headers` object is not the original's.
  - An operation using `RequiredIdempotencyKeyHeader` is also stamped.
  - A `$ref` to a component that isn't an inline shared response throws: ``POST /keyed: `NoContent` is not an inline shared response``.

## Relationships
- Imports `withAppLevelHeaders` and `withIdempotentReplay` from `scripts/contracts/response-headers.ts`, which is the code under test.
- Imports the `OpenApiDocument` type from `scripts/contracts/openapi-document.ts` and uses it to type the fixture documents.
- Uses `asStub` from `tests/support/stub.ts` (via the `@tests/stub` alias) to cast partial fixture objects to `OpenApiDocument`.
- `src/infrastructure/security/reencrypt.ts` is listed as a graph neighbor, but this file has no visible interaction with it.

## Notes
- The fixtures are deliberately partial, so the `asStub` casts bypass type checking.
- The comment on the 429 case says the idempotency ledger never sees a 429. That is why 429s are left plain.
