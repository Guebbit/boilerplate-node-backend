---
source: src/modules/users/module.ts
source_sha256: a4fc39b6d9e1ec3bf07c2d65df2fb246fe0b3f93dfdba2b997817fbc44510e57
context_sha256: e73b5b37abffd0105293cc29cc120ceccacd5bc01553db1f8aa13020987def1d
generated_at: 2026-12-14T12:19:12.391531+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/module.ts

## Purpose
Manifest entry for the `users` module. It registers the user record's admin-facing routes, locales, public webhook events, domain-event subscriptions, personal-data export sections, config and re-encryption hook with the kernel. It also wires hard-delete erasure: at registration it collects every module's `personalData` erase and minimise hooks so the hard-delete path can run them.

## Key elements
- **default export** (`satisfies AppModule`): the manifest, named `users`.
  - `mounts`: two routers on `/users`, `router` from `./routes` and `roleRouter` from `./role-routes`.
  - `locales`: the `locales` directory next to this file.
  - `publicEvents`: see below.
  - `subscribe`: registers a `USER_ERASED` handler that calls `resolveAnalyticsProvider().forget(userId)`.
  - `imageTargets`: `users` writes back through `userRepository.writebackImage`.
  - `staffReadPurposes`: maps `usersAuditActions.ADMIN_USER_VIEWED` to the purpose string "handling your account".
  - `figures.total`: counts users with `deletedAt: null`, so soft-deleted accounts are excluded. Deactivated and unverified accounts still count.
  - `personalData`: two export sections. `profile` uses `exportProfile`, and `signInMethods` uses `exportSignInMethods`. The latter lists linked providers and armed factors, with no secrets.
  - `reencrypt`: `reencryptUserPhones`.
  - `config`: `[usersConfig.slice]`.
- **`onRegistered(modules)`**: calls `resolvePersonalDataErasers` and `resolvePersonalDataMinimisers` over all enabled modules. It stores the results with `setPersonalDataErasers` and `setPersonalDataMinimisers` from `./erasure-registry`.
- **`publicEvents`**: maps `USER_ERASED` to the public event `user.erased` (payload `{ userId }`). It maps `USER_PROFILE_CHANGED` to `user.updated` (payload `{ userId, changed }`, field names only).

## Relationships
- **`@kernel/registry`**: supplies the `AppModule` and `PublicEventTarget` types and the two `resolvePersonalData*` helpers. The `webhooks` module reads `publicEvents` through `resolvePublicEvents`.
- **`@kernel/events`**: `onDomainEvent` and `DomainEventMap` are used for the erasure subscription and the public-event payload types.
- **`infrastructure/observability/analytics`**: `resolveAnalyticsProvider().forget` is called when a user is erased.
- **`./erasure-registry`**: receives the resolved erase and minimise hooks, which the module's hard-delete path then uses.
- **`./events`, `./config`, `./audit`, `./repository`, `./role-routes`**: provide the event constants, config slice, audit action, repository and role router used above.
- **`account` module**: signup and profile-update flows write through this module's `userRepository` image target. `account` also assembles the personal-data export from these sections, and its `onRegistered` follows the same pattern. The `account` integration tests (erasure ledger, purge deletions, staff restore) are graph neighbors.
- **`@modules/access`**: roles are read through its barrel only.
- **`api-keys` and `site` modules**: they are graph neighbors, but this file shows no direct interaction with them.

## Notes
- Erasure is decoupled. Other modules expose `personalData.erase` hooks, and `users` runs them all inside one transaction. This keeps their dependency arrows to `users` one-way.
- Public webhook payloads carry ids and field names only, never personal values.
- If the analytics `forget` call rejects, the dispatch fails. The outbox then retries it and eventually parks it as `dead`, which raises an alert.
- The `profile` export section returns `null` when the subject's row is gone. `account`'s assembly answers 404 for that section.
- The file header notes that `account` writes the same user document (the shared kernel). That link is not an import.
- Further reading: `docs/modules/users.md#its-neighbourhood`.
