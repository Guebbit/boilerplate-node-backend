---
source: src/modules/users/module.ts
source_sha256: a4fc39b6d9e1ec3bf07c2d65df2fb246fe0b3f93dfdba2b997817fbc44510e57
context_sha256: 22ea46e154fbb8b29a544fdc8ce7cf40419bb2ddd8f3a81898c613066caf4a25
generated_at: 2026-12-29T06:35:38.172565+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/module.ts

## Purpose
Manifest entry for the `users` module. It owns the user record (admin-facing search, read, write, soft delete) and registers the module's routes, locales, public events, event subscription, personal-data export sections, re-encryption job and config with the kernel. Hard-deleting an account runs every module's `personalData.erase` hook in one transaction, which keeps those modules' dependencies on `users` one-way.

## Key elements
- **Default export (`satisfies AppModule`)**: the manifest. Its fields are:
  - `name: 'users'`.
  - `mounts`: `router` and `roleRouter`, both at `/users`.
  - `locales`: the `locales` directory next to the file.
  - `config`: `[usersConfig.slice]`, which covers the PII encryption key (see `./config`).
- **`onRegistered(modules)`**: once all modules are known, it resolves their `personalData` erase and minimise hooks with `resolvePersonalDataErasers` and `resolvePersonalDataMinimisers`. It stores them with `setPersonalDataErasers` and `setPersonalDataMinimisers` in `./erasure-registry`, where the hard-delete path in `./services/remove.ts` reads them.
- **`publicEvents`**: webhook-visible events, carrying ids only.
  - `USER_ERASED` maps to `user.erased` with `{ userId }`.
  - `USER_PROFILE_CHANGED` maps to `user.updated` with `{ userId, changed }`. It sends field names only, not values.
- **`subscribe`**: listens for `USER_ERASED` and calls `resolveAnalyticsProvider().forget(userId)`. A rejection fails the dispatch, so the outbox retries it and parks it `dead` (alerting) rather than losing it.
- **`imageTargets`**: `users` writes images back through `userRepository.writebackImage`.
- **`staffReadPurposes`**: gives `usersAuditActions.ADMIN_USER_VIEWED` the purpose "handling your account".
- **`figures.total`**: counts users with `deletedAt: null`. Deactivated and unverified accounts count. Accounts scheduled for deletion do not, because scheduling stamps `deletedAt`.
- **`personalData`**: the export sections.
  - `profile` uses `exportProfile`.
  - `signInMethods` uses `exportSignInMethods`. It lists linked providers and armed factors, with no secrets.
  - `profile` returns `null` when the subject's row is gone. `account`'s export assembly answers 404 for this section.
- **`reencrypt`**: `reencryptUserPhones`. The phone is PII-encrypted.

## Relationships
- **`@kernel/registry`**: provides the `AppModule` and `PublicEventTarget` types and the erase/minimise resolvers. `webhooks` reads `publicEvents` through `resolvePublicEvents`.
- **`@kernel/events`**: provides `onDomainEvent` and `DomainEventMap`, used for the `USER_ERASED` subscription and the typed public-event payloads.
- **`infrastructure/observability/analytics`**: `resolveAnalyticsProvider()` is used to forget an erased user.
- **`./audit`, `./config`, `./events`**: the audit action constants, the config slice, and the event name constants.
- **`src/modules/access`**: the module header says roles are read through its barrel and never written directly.
- **`src/modules/account`**: authenticates against this module's barrel. It also writes the same user document (the "shared kernel", which is not in the import graph). Signup and profile-update flows use `userRepository`. Its `onRegistered` follows the same pattern for export sections. Its integration tests (erasure ledger, purge deletions, reap unverified, staff restore) exercise this module's behaviour.
- **Other modules** (`api-keys`, `personal-tokens`, `site`): they are graph neighbours. This file shows no direct interaction with them beyond their own erase hooks being collected by `onRegistered`.
- **`asyncapi.domain-events.yaml`**: it sits alongside this file and documents the module's domain events.

## Notes
- No value of the person's data goes into public event payloads. Ids and changed field names only.
- `account` registers no separate `users` image target, because it writes through this module's `userRepository`.
- The TOTP secrets on the user document are re-encrypted by `account`, not by this module's `reencrypt`.
