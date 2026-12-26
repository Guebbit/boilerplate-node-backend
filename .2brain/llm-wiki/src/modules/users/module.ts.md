---
source: src/modules/users/module.ts
source_sha256: a4fc39b6d9e1ec3bf07c2d65df2fb246fe0b3f93dfdba2b997817fbc44510e57
context_sha256: 0565d64b6bde3e3476fdc80769094b44e77e9ac40bfefa1c41d2b514d95c47cd
generated_at: 2026-12-25T00:33:49.179134+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/module.ts

## Purpose
Manifest entry for the `users` module: the user record's admin-facing search, read, write and soft delete. It wires the module into the kernel (routes, locales, public events, personal-data hooks, config) and collects every module's erasure and minimisation hooks so hard-deleting an account can run them. Roles are read through `@modules/access`'s barrel and never written from here.

## Key elements
- **Default export** (`satisfies AppModule`): the manifest. Fields:
  - `name: 'users'`.
  - `mounts`: `router` (from `./routes`) and `roleRouter` (from `./role-routes`), both at `/users`.
  - `locales`: the `locales` directory beside the file.
  - `onRegistered`, `publicEvents`, `subscribe`, `imageTargets`, `staffReadPurposes`, `figures`, `personalData`, `reencrypt` and `config`, each described below.
- **`onRegistered(modules)`**: calls `resolvePersonalDataErasers` and `resolvePersonalDataMinimisers` on all enabled modules. It stores the results with `setPersonalDataErasers` and `setPersonalDataMinimisers` in `./erasure-registry`, which the hard-delete path in `src/modules/users/services/remove.ts` uses.
- **`publicEvents`**: webhook-visible events, ids only.
  - `USER_ERASED` becomes `user.erased` with `{ userId }`.
  - `USER_PROFILE_CHANGED` becomes `user.updated` with `{ userId, changed }`. `changed` holds field names only, not values.
- **`subscribe`**: on `USER_ERASED`, calls `resolveAnalyticsProvider().forget(userId)`. A rejection fails the dispatch, so the outbox retries it and parks it `dead` (alerting).
- **`imageTargets`**: `users` writeback is `userRepository.writebackImage`.
- **`staffReadPurposes`**: maps `usersAuditActions.ADMIN_USER_VIEWED` to the purpose `'handling your account'`.
- **`figures.total`**: `userRepository.count({ deletedAt: null })`. This counts live accounts. Deactivated and unverified accounts are included. Accounts with a scheduled deletion are excluded, because that stamps `deletedAt`.
- **`personalData`**: export sections `profile` (via `exportProfile`) and `signInMethods` (via `exportSignInMethods`). `signInMethods` lists linked providers and armed factors, with no secrets.
- **`reencrypt`**: `reencryptUserPhones`.
- **`config`**: `[usersConfig.slice]`.

## Relationships
- `src/kernel/registry.ts`: supplies the `AppModule` and `PublicEventTarget` types and the two `resolvePersonalData*` functions. `webhooks` reads `publicEvents` through `resolvePublicEvents`.
- `src/kernel/events.ts`: supplies `onDomainEvent` and `DomainEventMap`, which type the public-event payloads.
- `src/infrastructure/observability/analytics/index.ts`: `resolveAnalyticsProvider().forget` is called on user erasure.
- `./routes`, `./role-routes`: the routers mounted at `/users`.
- `./repository`: `userRepository` supplies image writeback and the live-account count.
- `./erasure-registry`: holds the resolved erase and minimise hook lists.
- `./events`: defines `USER_ERASED` and `USER_PROFILE_CHANGED`.
- `./audit`: `usersAuditActions`. `./config`: `usersConfig`.
- `account`: its signup and profile-update flows write through this module's `userRepository`. The `account` integration tests (erasure ledger, purge deletions, staff restore) exercise behaviour tied to this module.
- `src/modules/site/module.ts` and `frontend-links.yaml` are graph neighbours. This file shows no direct interaction with them.

## Notes
- Hard-delete runs every module's `personalData.erase` hook in one transaction. This keeps those modules' dependency arrows to `users` one-way.
- `account` writes the same user document (the shared kernel) but is not in the import graph.
- The `profile` export collector returns `null` when the subject's row is gone. `account`'s assembly answers 404 for that section.
- The TOTP secrets on the user document are re-encrypted by `account`, not by this module's `reencrypt`, which covers only phones. The PII encryption key is documented in `./config`.
