---
source: src/modules/personal-tokens/controllers/get-personal-tokens.ts
source_sha256: 64b3a010884f6bd0a4b22196abea6bc7165a2886ba0a14bfbea1658f69ca07f1
context_sha256: 55defc74311ac13a14ce1e6355111e9035b8ffc3483497af38f9d1caae1447be
generated_at: 2026-12-25T00:26:54.300641+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/personal-tokens/controllers/get-personal-tokens.ts

## Purpose
Defines the two HTTP list controllers for personal tokens: `GET /account/personal-tokens` (the caller's own tokens) and `GET /personal-tokens` (every person's tokens, for staff). Both are thin wrappers that parse the query and delegate to the personal-tokens service. Neither returns a secret.

## Key elements
- `schema` (module-private): `ListPersonalTokensQueryParams` (from `@api/schemas.zod`) extended with `page: pageSchema` and `pageSize: pageSizeSchema`, then made `.partial()`, so every field is optional. It is shared by both controllers.
- `listPersonalTokens`: built with `createListController`. It calls `personalTokensService.listOwn(...)`. Tokens are newest first unless `sort` says otherwise.
- `listAllPersonalTokens`: built with `createListController`. It calls `personalTokensService.listAll(...)`. The result includes the owner's name.

Both controllers use `entity: 'personalTokens'` and `input: { csvLists: ['sort'] }`, so `sort` is split on commas. Both return `Promise<PersonalTokensResponse>`.

## Relationships
- `@infrastructure/surfaces/create-list-controller`: provides `createListController`, which handles the controller plumbing. This file supplies the entity name, schema, input options and a `runList` callback.
- `@infrastructure/http/schemas`: supplies `pageSchema` and `pageSizeSchema` for pagination.
- `@infrastructure/http/request`: supplies `tenantCallerContextOf(request)`, which builds the caller context passed to the service.
- `../services` (`personalTokensService`): supplies `listOwn` and `listAll`, which do the actual work.
- `@types`: supplies the `PersonalTokensResponse` type.
- `src/modules/personal-tokens/routes.ts`: the route definitions that attach these controllers to the two endpoints.

## Notes
- Only the service method differs between the two controllers. Both use the same schema and input config.
- This file does not check permissions. The "for staff" restriction on `GET /personal-tokens` is not visible here and must be enforced elsewhere, probably in the routes or the service.
