---
source: tests/unit/infrastructure/surfaces/create-search-controller.test.ts
source_sha256: 5ad5c16708821babbaa3ec939912bcfb5e7103f7c518a0f5614e26785f3ef5f7
context_sha256: 19a44af505a6fb980325e08b5d8ce30261bed65f334104bfea1ab57542eecd37
generated_at: 2026-12-14T13:59:08.336883+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/surfaces/create-search-controller.test.ts

## Purpose
Unit tests for `createSearchController`, the factory that builds the search-controller handler shared by list-and-search modules. The tests pin what the factory owns: `id` treated as a batch filter, the sort grammar, the module overlay (`extendInput`), and the refusal (422) and failure (500) answers.

## Key elements
- `schema` — a zod query schema with an optional `id: string[]`, used by the batch-id tests.
- `sortSchema` — a zod schema mirroring the contract's sort grammar: 1–3 tokens from `price`, `-price`, `title`, plus an optional `userId`.
- `makeRequest(query)` — builds a stub `Request` with empty `params`, an undefined `body`, and `is: () => false`. Cases override only the fields they test.
- `makeResponse()` — builds a stub `Response` with jest mocks for `setHeader`, `getHeader`, `removeHeader`, `status` and `json`. `status` and `json` are chainable.
- Test groups:
  - **id is a batch filter**
    - A repeated query key reaches `runSearch` as every id.
    - A single value becomes a one-element array.
  - **module overlay**
    - The `extendInput` value beats a caller-supplied `userId`.
    - The overlay receives split sort tokens (`['price', '-price']`), not the raw CSV.
  - **the answer**
    - A successful search answers 200 with the `runSearch` result as the JSON body.
  - **refusals and failures**
    - A body `sort` of `[]` answers 422 and `runSearch` is not called.
    - A body `sort` that is a CSV inside an item, a padded token, a bare string or an empty string answers 422. Only the query is split.
    - A query `sort` given as a CSV or as a repeated key is accepted and split into tokens.
    - A token outside the enum answers 422 with no search.
    - A rejected search answers 500 exactly once, never 200. The JSON body contains `type: 'about:blank'` and a numeric `status`.
    - A blank query sort (`,` or a space) is passed on with no `sort` key at all.

## Relationships
- Exercises `createSearchController` from `src/infrastructure/surfaces/create-search-controller.ts`. It calls it with `entity`, `schema`, `runSearch` and, in some cases, `extendInput`, then invokes the returned handler as `(request, response)`.
- Uses `asStub` from `tests/support/stub.ts` (imported as `@tests/stub`) to build typed `Request` and `Response` stubs.

## Notes
- Sort splitting applies only to the query string. A body `sort` must already be a valid array of tokens, otherwise the controller answers 422.
- Some assertions read `runSearch.mock.calls[0]?.[0]` with `toEqual` or `toMatchObject`, and others use `expect.objectContaining` on the first argument. The overlay-precedence test uses `toEqual`, so it checks the exact input object.
