---
source: src/modules/audit-logs/controllers/get-account-consultations.ts
source_sha256: 756707c33562f00bae2de8f9fba02bfa5c951ecd9ce881631f3cd25c7ba3f41e
context_sha256: 8575d78702e51a51c2344cfe5a3a8a4a830bc8148df76be2317b56a2c749cbfb
generated_at: 2026-12-14T11:49:22.740000+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/audit-logs/controllers/get-account-consultations.ts

## Purpose
Controller for `GET /account/consultations`, which returns the caller's own "who opened my data" list: one page of when staff opened the caller's data. The caller's id comes from the session and none is read from the request, so only the caller's own list can be requested.

## Key elements
- `getAccountConsultations`: the exported controller, built with `createListController`.
  - `entity: 'accountConsultations'` names the list.
  - `schema` is `ListAccountConsultationsQueryParams` (from `@api/schemas.zod`) extended with `page: pageSchema` and `pageSize: pageSizeSchema`, then made `.partial()`.
  - `runList` calls `auditLogService.listConsultationsOf(request.authContext!.id, parsed)`.

## Relationships
- `src/infrastructure/surfaces/create-list-controller.ts`: provides the factory that builds the controller from `entity`, `schema` and `runList`.
- `src/infrastructure/http/schemas.ts`: supplies `pageSchema` and `pageSizeSchema`, which replace the generated `page` and `pageSize` fields.
- `src/modules/audit-logs/service.ts`: exports `auditLogService`, whose `listConsultationsOf` method `runList` calls to do the actual lookup.
- `src/modules/audit-logs/account-routes.ts`: the route module that wires this controller to `GET /account/consultations`. The file itself doesn't show this wiring.

## Notes
- The `page`/`pageSize` swap, together with `.partial()`, keeps an absent value absent so `normalizePagination` can apply its defaults.
- `request.authContext!` is a non-null assertion. It relies on the `isAuth` check running before the controller, so the route must keep that guard in front of it.
- Further background is in `docs/modules/audit-logs.md#the-person-can-see-who-looked`.
