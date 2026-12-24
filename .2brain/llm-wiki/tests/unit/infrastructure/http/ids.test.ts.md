---
source: tests/unit/infrastructure/http/ids.test.ts
source_sha256: 4b6b221fac442332ac6376a1e82bb4923eb96f40dce2fea230ec3b5b00446eaf
context_sha256: de751959f49466f08a09dc721e2504f0a5a15924c7519f17dbbb2fd49f346713
generated_at: 2026-12-24T23:41:27.159744+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/ids.test.ts

## Purpose
Unit tests for the HTTP layer's malformed-id handling. The rule they pin: an id in the URL path that isn't this backend's own (not a 24-hex ObjectId) gets the same 404 as an unknown id. An id in a body or query gets a 422 `VALIDATION_ERROR` naming the field. The schema walk that locates id fields in a request schema is tested separately, because every body and query in the API depends on it finding all of them.

## Key elements
- **Fixtures**
  - `OBJECT_ID` is a valid 24-hex id.
  - `CONTRACT_VALID_NOT_AN_OBJECT_ID` (`'abc'`) passes the contract's `Id` schema but was never issued by this backend.
  - `idSchema()` mimics the generated Zod `Id`: `min(1)`, `max(64)`, and a regex built from `CONTRACT_ID_PATTERN`.
- **Helpers**
  - `makeRequest` stubs `params`, `body`, `query` and `is`.
  - `makeResponse` captures the status and JSON payload that get sent.
  - `errorsOf` extracts the `errors` array from what was sent.
  - `parsedAs` wraps `parseBody`.
- **`describe('requireId')`** covers:
  - A well-formed path id is returned and nothing is sent.
  - A capitalised path id is returned in its lower-case stored form.
  - A malformed path id gives 404 `NOT_FOUND` with the module's `notFound` copy.
  - `notFound: null` falls back to the generic not-found message.
  - `notFound` may be a function.
  - The `name` option picks which param is read.
  - A malformed id from the body or query (`surface` option) gives 422 `VALIDATION_ERROR` with `details.field`.
  - A missing body id gives a required-field message instead of the invalid-format one.
  - The path wins over a conflicting body id.
- **`describe('malformedIdIssues')`** runs against a strict schema with id fields in several shapes. It checks that:
  - Ids are flagged by dotted path (`id.1`, `items.1.productId`, `address.id`) for scalars, arrays, nested objects and `z.preprocess` pipes.
  - Non-id fields are never read.
  - Missing, null or mistyped ids are left to the schema.
  - Fields in the `flagged` set are skipped.
  - The issue shape is `VALIDATION_ERROR` with the invalid-format message.
  - Ids inside unions and intersections are found.
  - Non-Zod-4 schemas, and schemas without the contract pattern, are treated as having no ids.
- **`describe('parseBody with id fields')`** covers `parseBody` with an id schema. A valid body is returned. A well-formed-but-foreign id gives 422 with `details.field`. A bad id and a bad quantity are reported together, each once.

## Relationships
- Tests `requireId`, `malformedIdIssues`, `withStoredIds` and `CONTRACT_ID_PATTERN` from `src/infrastructure/http/ids.ts`. `withStoredIds` is imported, but its tests are not visible in the shown portion.
- Exercises `parseBody` from `src/infrastructure/http/controller.ts` to check that id checks are integrated into body parsing and produce a 422 response.
- Uses `t` from `src/infrastructure/i18n` (`index.ts`) to compute the expected messages from translation keys.
- Uses `asStub` from `tests/support/stub.ts` to build typed `Request`, `Response` and schema stubs.
- `src/infrastructure/i18n/context.ts` is a graph neighbour, but the shown portion of the file doesn't use it.

## Notes
- Response stubs only implement `setHeader`, `getHeader`, `removeHeader`, `status` and `json`. The tests rely on `rejectResponse` using only those.
- Tests that use the `OBJECT_ID.toUpperCase()` input first assert that it differs from the original, so the case check can't pass vacuously.
- `flaggedFields` sorts its output (`toSorted`), so ordering isn't part of the assertions.
