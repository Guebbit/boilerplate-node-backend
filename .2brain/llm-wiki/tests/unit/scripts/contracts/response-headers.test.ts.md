---
source: tests/unit/scripts/contracts/response-headers.test.ts
source_sha256: 7c39d7a7bd6d052d946de4487b93c8685aaae189c468155170c56f158ba067c2
context_sha256: e204cf7f896e61a1daed1304de9147a9f757c759144af8857c7f060cec130551
generated_at: 2026-12-14T14:09:10.299622+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/contracts/response-headers.test.ts

## Purpose
Unit tests for `withAppLevelHeaders` and `withIdempotentReplay`, the post-bundle steps that stamp response headers no operation declares by hand. The tests use small in-file OpenAPI documents rather than real operations, because the property under test is the stamping rule itself.

## Key elements
- `HEADERS`: the sample root map, `x-request-id -> RequestId` and `Cache-Control -> CacheControl`.
- `bundle(root?)`: builds a minimal document with a plain read, a read with its own `Cache-Control`, a `$ref` 404 and a shared `NotFound` component. It defaults to the `x-app-level-headers` root key.
- `writes(created)`: builds a keyed POST and a plain POST that both point at the shared `Conflict` response. The keyed POST also points at `TooManyRequests`.
- `applied(step, document)`: runs a step that mutates in place and returns the document.
- `describe('withAppLevelHeaders')` checks that:
  - every inline response and every shared component response gets the root headers, as `$ref`s to `#/components/headers/...`;
  - a header the response already declares wins, whatever its case, and `$ref` responses are left alone;
  - `ETag` is not stamped on `put`/`patch` answers (they get `headers: {}`) but is stamped on `get`;
  - the `x-app-level-headers` root key is removed afterwards;
  - a root with no map throws an error matching `/x-app-level-headers/`.
- `describe('withIdempotentReplay')` checks that:
  - `Idempotent-Replayed` is added to every inline response of an operation that has the idempotency key parameter, and to no other operation;
  - a keyed `$ref` is redirected to a new `<Name>Replayable` component, while a non-keyed `$ref` keeps the original;
  - a 429 stays plain and gets no twin;
  - twins are deep clones, so stamping one does not alter the original;
  - an operation with `RequiredIdempotencyKeyHeader` is also stamped;
  - a `$ref` to a missing or non-inline shared response throws `POST /keyed: \`NoContent\` is not an inline shared response`.

## Relationships
- Imports `withAppLevelHeaders` and `withIdempotentReplay` from `scripts/contracts/response-headers.ts`, the code under test.
- Imports the `OpenApiDocument` type from `scripts/contracts/openapi-document.ts` to type the fixtures.
- Uses `asStub` from `tests/support/stub.ts` (imported as `@tests/stub`) to cast the partial documents to `OpenApiDocument`.
- `src/infrastructure/security/reencrypt.ts` is a graph neighbor, but this file does not reference it.

## Notes
- The tests spell out the rules as design intent: a 429 is left plain "because the ledger never sees one", and `ETag` is left off write answers because only an operation that answers a real tag should declare one.
- Both steps mutate the document they are given and return nothing.
