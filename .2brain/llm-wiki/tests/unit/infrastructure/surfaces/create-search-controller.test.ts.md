---
source: tests/unit/infrastructure/surfaces/create-search-controller.test.ts
source_sha256: 5ad5c16708821babbaa3ec939912bcfb5e7103f7c518a0f5614e26785f3ef5f7
context_sha256: 19a44af505a6fb980325e08b5d8ce30261bed65f334104bfea1ab57542eecd37
generated_at: 2026-12-14T09:15:03.850098+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/surfaces/create-search-controller.test.ts

## Purpose
Unit tests for `createSearchController`, the factory that builds the search-controller handler shared by every list-and-search module. It pins what the factory owns: treating `id` as a batch filter, the sort grammar, the module overlay (`extendInput`), and the refusal (422) and failure (500) responses.

## Key elements
- `schema`: a zod query schema with an optional `id` string array, used for the `id` tests.
- `sortSchema`: a zod schema that mirrors the contract's sort grammar. `sort` is an array of 1–3 tokens from `price | -price | title`, plus an optional `userId`.
- `makeRequest(query)`: builds a stub `Request` with empty `params`, the given `query`, no `body`, and `is: () => false`.
- `makeResponse()`: builds a stub `Response` with `jest.fn()` mocks for `setHeader`, `getHeader`, `removeHeader`, `status` and `json`. `status` and `json` are chainable.
- Test groups:
  - **id is a batch filter**: a repeated `id` key yields every value, and a single value yields a one-element array.
  - **module overlay**:
    - The `extendInput` value overrides a caller-supplied `userId`.
    - `extendInput` receives the already-split sort tokens (`'price,-price'` becomes `['price', '-price']`), not the raw CSV.
  - **the answer**: a successful search responds with status 200 and the search result as the JSON body.
  - **refusals and failures**:
    - A body `sort` that is `[]`, a CSV inside an item, a padded token, a bare string or an empty string gives 422 and no search.
    - A query `sort` that is a CSV or a repeated key is split and passed to `runSearch`.
    - A token outside the enum gives 422 and no search.
    - A rejected search gives a single `status(500)` call, no 200, and a JSON body containing `type: 'about:blank'` and a numeric `status`.
    - A blank query sort (`','` or `' '`) reaches `runSearch` with no `sort` property at all.

## Relationships
- Tests `createSearchController` from `src/infrastructure/surfaces/create-search-controller.ts`. They call it with `{ entity, schema, runSearch, extendInput? }` and invoke the returned handler with `(request, response)`.
- Uses `asStub` from `tests/support/stub.ts` (imported as `@tests/stub`) to build typed `Request` and `Response` stubs.

## Notes
- Only the query string is split on commas. A body `sort` must already be a proper array of valid tokens, or the request is refused with 422.
- The overlay takes precedence over caller input. A query `userId` is replaced by the `extendInput` value.
- On failure, the test asserts that `status` is called exactly once (with 500), so a 200 is never also sent.
