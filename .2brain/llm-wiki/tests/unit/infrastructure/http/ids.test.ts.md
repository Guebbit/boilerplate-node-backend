---
source: tests/unit/infrastructure/http/ids.test.ts
source_sha256: b5e04176c4d7ea84ffd28b2713cc33fac588909bb7451cc0eb261c5bb1a0c635
context_sha256: de751959f49466f08a09dc721e2504f0a5a15924c7519f17dbbb2fd49f346713
generated_at: 2026-12-14T13:46:36.686976+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/ids.test.ts

## Purpose
Unit tests for the HTTP id-handling rule: a malformed id in a URL path gets the same 404 as an unknown id, while a malformed id in a body or query gets a 422 `VALIDATION_ERROR` naming the field. It also tests the schema walk that finds id fields in request schemas, since every body and query in the API relies on that walk finding all of them.

## Key elements
- **Test constants and helpers**
  - `OBJECT_ID` is a valid 24-hex ObjectId.
  - `CONTRACT_VALID_NOT_AN_OBJECT_ID` (`'abc'`) passes the contract's `Id` schema but was never issued by this backend.
  - `idSchema()` builds a Zod string with `min(1)`, `max(64)` and `CONTRACT_ID_PATTERN`, mirroring the generated contract `Id`.
  - `makeRequest` stubs an Express `Request` with `params`, `body`, `query` and `is`.
  - `makeResponse` stubs a `Response` and captures the status and JSON payload.
  - `errorsOf` reads the `errors` array from the captured payload.
- **`describe('requireId')`** covers:
  - A well-formed path id is returned and nothing is sent.
  - A capitalised path id comes back in its lower-case stored form.
  - A malformed path id gets a 404 `NOT_FOUND` with the module's copy. With `notFound: null` it falls back to the generic not-found copy. A function `notFound` builds the message from the id.
  - The `name` option selects which param is read.
  - A malformed body or query id gets a 422 with `details.field`. A missing body id gets the "required" message instead of the invalid-format message.
  - When both are present, the path id wins over a body id.
- **`describe('malformedIdIssues')`** runs against a schema containing:
  - scalar ids
  - array ids
  - ids nested in arrays of objects
  - ids in nested objects
  - nullable ids
  - ids inside a `z.preprocess` pipe
  - non-id fields
  
  It checks that:
  - Fields are flagged by dotted path (e.g. `items.1.productId`, `id.2`).
  - Non-id fields are never read.
  - Missing, null or mistyped values are left to the schema.
  - Already-flagged fields passed in the `flagged` set are skipped.
  - Ids inside a union and an intersection are found.
  - A non-Zod-4 schema, or a schema without the contract pattern, is treated as having no ids.
- **`describe('parseBody with id fields')`** checks `parseBody` with a schema holding an id and a quantity:
  - It returns the parsed body when every id is valid.
  - It answers 422 for a contract-valid id this backend never issued.
  - It reports a bad id and a bad quantity together, each once.
  - The `parsedAs` helper wraps `parseBody` with a stub response. The visible part of the file ends partway through this block.

## Relationships
- `src/infrastructure/http/ids.ts` is the unit under test, via `CONTRACT_ID_PATTERN`, `malformedIdIssues`, `requireId` and `withStoredIds`. `withStoredIds` is imported, but its tests are not in the visible portion.
- `src/infrastructure/http/controller.ts` supplies `parseBody`, which the last block tests for how it handles id fields.
- `src/infrastructure/i18n/index.ts` supplies `t`, used to build the expected messages, so the assertions follow the translation keys rather than literal text.
- `src/infrastructure/i18n/context.ts` is a graph neighbor. No direct use is visible in the shown portion.
- `tests/support/stub.ts` supplies `asStub`, used to build the Request and Response stubs and the fake non-Zod schema.

## Notes
- Expected messages are computed with `t(...)` rather than hardcoded, so the tests do not depend on the literal translations. The one exception is the function-built `notFound` message, which is a literal string.
- The response stub implements `setHeader`, `getHeader` and `removeHeader` as `jest.fn()` alongside `status` and `json`. The `rejectResponse` path evidently needs these.
- Field-order assertions sort the flagged fields (`toSorted()`), so order is not part of what is tested.
