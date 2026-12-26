---
source: src/modules/audit-logs/controllers/get-account-consultations.ts
source_sha256: 2de1e6ef72cfb2309393bb0d73bea13c30e353f47678a84747470d2e4cd89f33
context_sha256: 8575d78702e51a51c2344cfe5a3a8a4a830bc8148df76be2317b56a2c749cbfb
generated_at: 2026-12-25T00:19:38.676287+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/audit-logs/controllers/get-account-consultations.ts

## Purpose
Controller for `GET /account/consultations`: returns the caller's own "who opened my data" list, meaning one page of when staff opened the caller's data. It takes the user id from the auth context and never from the request, so a caller can only ask for their own list.

## Key elements
- `getAccountConsultations`: a list controller built with `createListController`.
  - `entity`: `'accountConsultations'`.
  - `schema`: `ListAccountConsultationsQueryParams` (from `@api/schemas.zod`), extended with the infrastructure `pageSchema` and `pageSizeSchema` and then made `.partial()`.
  - `runList`: calls `auditLogService.listConsultationsOf(request.authContext!.id, parsed)`.

## Relationships
- `src/infrastructure/surfaces/create-list-controller.ts`: supplies the controller factory that this file configures.
- `src/infrastructure/http/schemas.ts`: provides `pageSchema` and `pageSizeSchema`, which replace the generated `page` and `pageSize` fields.
- `src/modules/audit-logs/service.ts`: exports `auditLogService`, whose `listConsultationsOf` method this file calls to fetch the data.
- `src/modules/audit-logs/account-routes.ts`: the route file that exposes this handler. The code here doesn't show how the route is registered.

## Notes
- The `page` and `pageSize` fields are swapped for the infrastructure versions so that an absent value stays absent for `normalizePagination`. The `.partial()` call makes every query parameter optional.
- `request.authContext!` is a non-null assertion. It relies on the `isAuthOrOwnerToken` guard having run before this handler, so the route must keep that guard in front of it.
- The auth context can come from a session or a personal token.
- Further background is in `docs/modules/audit-logs.md#the-person-can-see-who-looked`.
