---
source: src/infrastructure/surfaces/create-list-controller.ts
source_sha256: a160de1ce86ac809706e14ce6da2fcbdfa58f834afdf2c4223e68ac287fa6f51
context_sha256: 5126e67c21e55b786a26e18d1253b1d7e5f95563ca11a236204c1f070087e88d
generated_at: 2026-12-29T06:12:52.136276+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/surfaces/create-list-controller.ts

## Purpose
A factory that builds the standard paged-list Express controller once, so each module only supplies what differs per entity. The flow is: read the query-string input (`readInput` with `surface: 'list'`), validate it against a Zod schema, run the module's query, send the result, and handle errors. It is a sibling of `createSearchController`. The two are kept separate because a search reads the body first (so one controller can serve `GET /x` and `POST /x/search`), while a list has no body.

## Key elements
- **`ListControllerSpec<TSchema, TResult>`** is the per-entity config interface:
  - `entity`: plural, camel-cased name (e.g. `'inventoryLevels'`). It is used to name the operation, so logs, stack traces and the generated `docs/modules/` tables match the handler.
  - `schema`: the generated query schema, including `page`/`pageSize`, made `.partial()` so absent values stay absent and `normalizePagination` owns the defaults.
  - `input?`: a `RequestInputDeclaration` minus `surface`, for fields a query string cannot type.
  - `runList(parsed, request)`: runs the module's query and returns the bare payload. `successResponse` sends it as the body, so a service must not pre-wrap it.
- **`createListController(spec)`** returns an Express handler. It does the following:
  1. It builds the operation name with `operationName('get', entity)`, for example `getInventoryLevels`.
  2. It wraps the handler in `namedHandler(operation, ...)`.
  3. It calls `readInput` with `surface: 'list'` and `numbers: ['page', 'pageSize', ...(input?.numbers ?? [])]`.
  4. It validates the result with `parseBody(schema, ..., response)`. On failure `parseBody` has already sent a 422 and returned a falsy value, so the handler resolves without doing more.
  5. It calls `runList`, sends the result with `successResponse`, and attaches `.catch(catchAs(response, operation))`. That catch logs the failure under the operation name, then answers 500.

## Relationships
- `@infrastructure/http/controller` supplies `catchAs`, `namedHandler`, `operationName` and `parseBody`.
- `@infrastructure/http/request` supplies `readInput` and the `RequestInputDeclaration` type.
- `@infrastructure/http/response` supplies `successResponse`.
- These list controllers appear to be built with this factory:
  - `api-keys/controllers/get-api-keys.ts`
  - `audit-logs/controllers/get-account-consultations.ts`
  - `audit-logs/controllers/get-audit.ts`
  - `observability/controllers/get-observability-audit.ts`
  - `personal-tokens/controllers/get-personal-tokens.ts`
  - `webhooks/controllers/get-deliveries.ts`
  - `webhooks/controllers/get-subscriptions.ts`
- `tests/unit/infrastructure/surfaces/create-list-controller.test.ts` covers it.

## Notes
- A caller's `input.numbers` is appended to `page`/`pageSize`, not substituted for them.
- `page` and `pageSize` must be decoded as numbers before schema validation, because the schema accepts numbers only.
- The handler name is derived from `entity`, so a wrong `entity` value changes the logged and documented operation name.
