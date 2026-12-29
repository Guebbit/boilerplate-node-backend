---
source: src/modules/personal-tokens/controllers/get-personal-tokens.ts
source_sha256: 9bc1026204b11e5435c834eb06c0bada74f57ea5c3dc8a41ada86af23ce19037
context_sha256: 55defc74311ac13a14ce1e6355111e9035b8ffc3483497af38f9d1caae1447be
generated_at: 2026-12-29T06:32:18.509187+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/personal-tokens/controllers/get-personal-tokens.ts

## Purpose
Defines the two HTTP list controllers for personal tokens: `GET /account/personal-tokens` (the caller's own tokens) and `GET /personal-tokens` (every person's tokens, for staff). Neither response contains a secret.

## Key elements
- `ownSchema`: a query schema built from `ListPersonalTokensQueryParams`. It overrides `page` and `pageSize` with the shared `pageSchema` and `pageSizeSchema`, then makes every field optional with `.partial()`.
- `staffSchema`: the same construction from `ListAllPersonalTokensQueryParams`. It adds `credential` and `owner` on top of the own list's query.
- `listPersonalTokens`: a controller from `createListController` for the entity `personalTokens`. It parses `sort` as a comma-separated list (`csvLists: ['sort']`). It calls `personalTokensService.listOwn(tenantCallerContextOf(request), parsed)`. Results are newest first unless `sort` says otherwise.
- `listAllPersonalTokens`: the staff controller, built the same way. It calls `personalTokensService.listAll(...)`. Each token comes with the owner's name.

Both `runList` callbacks are typed to return `Promise<PersonalTokensResponse>`.

## Relationships
- `@infrastructure/http/schemas` supplies `pageSchema` and `pageSizeSchema`, which replace the generated `page` and `pageSize` fields.
- `@infrastructure/http/request` supplies `tenantCallerContextOf`, which turns the request into the caller context passed to the service.
- `@infrastructure/surfaces/create-list-controller` supplies `createListController`, which builds both exported controllers from the entity name, schema, input options and `runList`.
- `../services` (`personalTokensService`) does the listing through `listOwn` and `listAll`.
- `@types` supplies the `PersonalTokensResponse` type.
- `@api/schemas.zod` supplies the generated query-param schemas. This file isn't in the neighbor list.
- `src/modules/personal-tokens/routes.ts` is the module's routes file. That file presumably mounts these controllers on the two paths. This file doesn't show the wiring.

## Notes
- The controllers contain no business logic. Parsing, pagination and response handling are left to `createListController`, and the listing itself to the service.
- The staff controller's file doesn't enforce staff-only access. If it is enforced, it happens outside this file, for example in the routes or the service.
