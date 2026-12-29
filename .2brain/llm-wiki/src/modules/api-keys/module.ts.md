---
source: src/modules/api-keys/module.ts
source_sha256: d90564fdb6661ec207d05eb20e2ea3037fbe5125d736e26ed17631c48679781a
context_sha256: 81b934d5f5f046aa18f66d90a126290d610b1ec5e8f4018fcb01daada88a3516
generated_at: 2026-12-29T06:27:52.280169+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/api-keys/module.ts

## Purpose
Manifest entry for the `api-keys` module, which handles machine-to-machine credentials: minting, listing, and revoking keys, plus a `CredentialResolver` that lets an `sk_...` bearer token authenticate a request the way a JWT does. The module owns the `apikeys` collection outright, and no other module reads or writes it.

## Key elements
- **`credentialResolver`**: a single module-lifetime object `{ fromBearerToken }`. Registering it again is a no-op, whereas a fresh object each time would trip the kernel's two-sign-in-modules throw.
- **`onRegistered`**: calls `registerCredentialResolver('api_key', credentialResolver)`. It runs only once the module is known to be enabled.
- **Default export (`satisfies AppModule`)**: the manifest.
  - `name: 'api-keys'`.
  - `mounts`: the `router` at `/api-keys`.
  - `onRegistered`.
  - `subscribe`: wires the domain-event handlers described below.
  - `locales` and `templates`: the `locales` and `templates` directories next to the file.
  - `personalData`: one `apiKeys` section.
    - `collect` calls `findOwnApiKeys(subject.userId)`.
    - `erase` calls `eraseOwnedKeys(subject, session)`.
- **Event subscriptions** (in `subscribe`):
  - `ACCOUNT_SESSIONS_REVOKED` calls `revokeAllMintedBy(userId, reason, new Date(endedAt))`. It does nothing when `reason` is `'password-change'`.
  - `USER_ROLE_CHANGED` calls `ownerRoleChanged(userId)`.
  - `USER_DEACTIVATED` calls `ownerLeft(userId, 'owner-banned')`.
  - `USER_DELETION_SCHEDULED` calls `ownerLeft(userId, 'owner-deletion-requested')`.
  - `USER_REMOVED` calls `ownerLeft(userId, 'owner-removed')`.

## Relationships
- **`@kernel/registry`**: supplies the `AppModule` type that the manifest must satisfy.
- **`@kernel/authentication`**: supplies `registerCredentialResolver`. This follows the same "module fills a kernel port" shape that `account/module.ts`'s `registerAuthResolver` already establishes.
- **`@kernel/events`**: supplies `onDomainEvent`, used for all subscriptions.
- **`@modules/account`**: supplies the `ACCOUNT_SESSIONS_REVOKED` event constant. `account` only announces the event and knows nothing about keys. The list of revocation causes lives in `account/domain/revocation.ts`.
- **`@modules/users`**: supplies the `USER_*` event constants for the owner's lifecycle.
- **`./routes`**: supplies the `router` that is mounted.
- **`./services/resolver`**: supplies `fromBearerToken`.
- **`./services/api-keys`**: supplies `findOwnApiKeys`, `eraseOwnedKeys` and `revokeAllMintedBy`.
- **`./services/owner-changes`**: supplies `ownerLeft` and `ownerRoleChanged`.
- **Integration tests** (`activity`, `api-keys`, `global-limit-refund`, `owner-changes`, `revoked-by-account`): exercise this module.

## Notes
- The resolver is registered in `onRegistered`, not at import time. Otherwise anything that merely imports the file (a type, a test) would enable `sk_...` authentication for the whole app.
- A password change ends sessions but leaves keys alone, because a key does not hold the password. Other session-revoking causes revoke the keys the person minted, since a key outlives every session.
- Owner changes (role change, ban, deletion request, removal) never alter a key. The key managers are mailed to replace the key, and the key keeps working.
- On account erasure, a destroyed account's keys lose their owner but keep working. The exception is an account that was banned: its keys are revoked, inside the same transaction (`services/api-keys.ts`).
