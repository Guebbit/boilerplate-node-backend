---
source: src/modules/account/controllers/update-account.ts
source_sha256: b383847481828702c5b7747377a60f61ad1704ac8fc7a7cb069fa06e9a7683d2
context_sha256: d313ecfdafafbeb8ff40b7dd46484d33e5f440da088281b025bc9ba524e899c5
generated_at: 2026-12-24T23:54:58.820170+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/controllers/update-account.ts

## Purpose
Defines the controllers for `PUT /account` (replace) and `PATCH /account` (merge). Both act on the caller's own account. The request carries no id, so the id comes from `request.authContext.id`. Email is not editable here. It changes only through `POST /account/email-change`.

## Key elements
- `replaceAccount` and `updateAccount`: the PUT and PATCH handlers. Both are destructured from a single `createUpdateController` call.
- Controller config:
  - `versioned: true` and `entity: 'account'`.
  - `replaceSchema` and `patchSchema`: `ReplaceAccountBody` and `UpdateAccountBody`, each extended so `locale` is validated with `wellFormedLocale`.
  - `input.booleans: ['analyticsConsent']`: this boolean arrives as a string when an edit carries an avatar (multipart).
  - `keptWhenOmitted: ['imageUrl']`: a PUT that omits the avatar keeps the current one, because clients cannot send it back.
  - `idFrom`: returns `request.authContext!.id`.
  - `update`: wraps a profile update call in `writeWithUploadedImage`, passing the changes merged with the resolved image and the caller context from `callerContextOf(request)`.
  - `present`: shapes the response from the user and the tenant role in `request.authContext!.roles.tenant`.

## Relationships
- `src/infrastructure/surfaces/create-update-controller.ts`: supplies the factory that builds both handlers.
- `src/infrastructure/http/request.ts`: provides `callerContextOf`, which builds the caller context passed to the update.
- `src/infrastructure/http/uploads.ts`: provides `writeWithUploadedImage`, which resolves an uploaded or provided image before the write.
- `src/infrastructure/http/schemas.ts`: provides `wellFormedLocale`, used on both schemas.
- `src/modules/account/services/index.ts`: supplies `accountService`, whose `updateProfile` performs the update. It merges the fields and audits the change itself.
- `src/modules/users/friends/account.ts`: supplies `accountUserService`, whose `toAccount` shapes the response.
- `src/modules/account/routes.ts`: mounts these handlers. The file's comment says every mount runs after `isAuthOrOwnerToken`.

## Notes
- The non-null assertions on `request.authContext!` depend on `isAuthOrOwnerToken` running first on every route that mounts these handlers.
- `present` takes the role from the already-resolved auth context, as `get-account.ts` does. A profile edit never changes the role, so there is no second lookup.
- The body schemas are imported from `@api/schemas.zod`, and they refuse `email`.
- Further background is in `docs/modules/account.md#proving-an-address`.
