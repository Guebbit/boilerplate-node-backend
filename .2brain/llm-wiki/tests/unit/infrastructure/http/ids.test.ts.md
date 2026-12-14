---
source: tests/unit/infrastructure/http/ids.test.ts
source_sha256: b5e04176c4d7ea84ffd28b2713cc33fac588909bb7451cc0eb261c5bb1a0c635
context_sha256: de751959f49466f08a09dc721e2504f0a5a15924c7519f17dbbb2fd49f346713
generated_at: 2026-12-14T09:04:04.714819+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/ids.test.ts

## Purpose
Unit tests for how the HTTP layer treats malformed ids. The rule under test is that a malformed id in a URL path gets the same 404 as an unknown id. A malformed id in a body or query gets a 422 `VALIDATION_ERROR` that names the field. The file also pins the schema walk that finds id fields in a request schema, since every body and query in the API relies on it finding all of them.

## Key elements
- **Test constants and helpers:**
  - `OBJECT_ID` is a valid 24-hex id.
  - `CONTRACT_VALID_NOT_AN_OBJECT_ID` (`'abc'`) passes the contract's `Id` schema but is not an ObjectId this backend issued.
  - `idSchema()` builds a Zod string with min 1, max 64 and the `CONTRACT_ID_PATTERN` regex, mirroring the generated contract `Id`.
  - `makeRequest` and `makeResponse` are stubs (via `asStub`). The response stub captures the status and JSON payload into `sent`.
  - `errorsOf` reads the `errors` array from what was sent.
  - `parsedAs` parses a body with `parseBody` against a stubbed response.
- **`describe('requireId')`:**
  - A well-formed path id is returned and nothing is sent.
  - A capitalised path id comes back in its lower-case stored form.
  - A malformed path id gets a 404 `NOT_FOUND` with the module's copy, or `generic.error-not-found` when `notFound` is `null`. `notFound` can also be a function that builds the message.
  - The `name` option selects which param is read.
  - With `surface: 'write'` or `'delete'`, a malformed body or query id gets a 422 with `details.field`.
  - A missing body id gets a `validation.required` message instead of the malformed-format one.
  - A path id wins over a conflicting body id.
- **`describe('malformedIdIssues')`:** runs against a strict schema with scalar, array, nested, object-in-array, nullable and `z.preprocess`-piped id fields.
  - It flags ids by dotted path, for example `id.1`, `items.1.productId`, `address.id`.
  - It ignores non-id fields.
  - It leaves missing, null or mistyped ids to the schema.
  - It skips fields passed in the `flagged` set.
  - Each issue is a `VALIDATION_ERROR` with the `validation.invalid-format` message.
  - It finds ids inside unions and intersections.
  - It reports no ids for a non-Zod-4 schema or for a schema built without the contract pattern.
- **`describe('parseBody with id fields')`:**
  - A valid body is returned unchanged.
  - An id the contract accepts but the backend never issued gets a 422 with the field in `details`.
  - A bad id and a bad quantity are reported together, each once.
  - The rest of this suite is not shown.

## Relationships
- `src/infrastructure/http/ids.ts` is the subject. The file imports `CONTRACT_ID_PATTERN`, `malformedIdIssues`, `requireId` and `withStoredIds` from it. `withStoredIds` is imported, but its tests are not in the visible portion.
- `src/infrastructure/http/controller.ts` supplies `parseBody`, which is tested for how it combines schema errors with id errors.
- `src/infrastructure/i18n/index.ts` supplies `t`, used to build the expected translated messages.
- `src/infrastructure/i18n/context.ts` is a graph neighbour, but no direct use is visible in the shown content.
- `tests/support/stub.ts` supplies `asStub`, used to build partial `Request` and `Response` objects.

## Notes
- Expected messages are computed with `t(...)` rather than hard-coded, so the assertions do not depend on the locale strings. The exceptions are `notFound` functions, which return literal text.
- The capitalisation test first asserts that `OBJECT_ID.toUpperCase()` differs from `OBJECT_ID`. An id with no letters would pass unchanged and prove nothing.
- Findings are sorted with `toSorted()` before comparison, so the tests do not depend on order.
