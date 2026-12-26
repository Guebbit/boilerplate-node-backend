---
source: src/modules/api-keys/module.ts
source_sha256: d90564fdb6661ec207d05eb20e2ea3037fbe5125d736e26ed17631c48679781a
context_sha256: 59aaa034d0aa751475858e99aad43237b52108ef44c79ee8b790803f84c0dd24
generated_at: 2026-12-25T00:15:38.401044+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/api-keys/module.ts

## Purpose
Module manifest for `api-keys`, the machine-to-machine credentials feature (mint, list, revoke). It wires the module into the app: routes, event subscriptions, locales/templates, personal-data handling, and registration of the resolver that lets an `sk_...` bearer token authenticate a request like a JWT. Per the header, the module owns the `apikeys` collection outright.

## Key elements
- **Default export** (`satisfies AppModule`): the manifest with `name: 'api-keys'`, a mount at `/api-keys` using `router`, `onRegistered`, `subscribe`, `locales` (`./locales`), `templates` (`./templates`), and `personalData`.
- **`credentialResolver`**: a single module-lifetime object `{ fromBearerToken }`. It is reused so a repeat registration is a no-op. A fresh object each time would trip the kernel's two-sign-in-modules throw.
- **`onRegistered`**: calls `registerCredentialResolver('api_key', credentialResolver)`. It runs only once the module is known to be enabled, so merely importing the file can't turn on `sk_...` auth.
- **`subscribe`**: registers domain-event handlers:
  - `ACCOUNT_SESSIONS_REVOKED` calls `revokeAllMintedBy(userId, reason, new Date(endedAt))`. It skips the `'password-change'` reason, because a key doesn't hold the password.
  - `USER_ROLE_CHANGED` calls `ownerRoleChanged(userId)`.
  - `USER_DEACTIVATED` calls `ownerLeft(userId, 'owner-banned')`.
  - `USER_DELETION_SCHEDULED` calls `ownerLeft(userId, 'owner-deletion-requested')`.
  - `USER_REMOVED` calls `ownerLeft(userId, 'owner-removed')`.
- **`personalData`**: one section, `apiKeys`. `collect` uses `findOwnApiKeys(subject.userId)`. `erase` uses `eraseOwnedKeys(subject, session)`.

## Relationships
- `@kernel/registry`: supplies the `AppModule` type that the manifest satisfies.
- `@kernel/authentication`: supplies `registerCredentialResolver`, the kernel port this module fills.
- `@kernel/events`: supplies `onDomainEvent`, used for all subscriptions.
- `@modules/account` (`index.ts`): supplies `ACCOUNT_SESSIONS_REVOKED`. The account module's event contract is in `asyncapi.domain-events.yaml`. The account module only announces the event and knows nothing about keys.
- `@modules/users`: supplies the `USER_*` event constants.
- `./routes`: supplies the `router` mounted at `/api-keys`.
- `./services/resolver`: supplies `fromBearerToken`.
- `./services/api-keys`: supplies `findOwnApiKeys`, `eraseOwnedKeys`, and `revokeAllMintedBy`.
- `./services/owner-changes`: supplies `ownerRoleChanged` and `ownerLeft`.
- The integration tests in `tests/integration/` (activity, api-keys, global-limit-refund, owner-changes, revoked-by-account) cover this module's behavior.

## Notes
- Owner-side events (role change, ban, deletion request, removal) don't revoke keys. Per the header comment, the key managers are mailed to replace the key, and the key keeps working.
- Session-revocation events do revoke the keys the person minted. A key outlives every session. The list of causes lives in `src/modules/account/domain/revocation.ts`.
- On account erasure, the owned keys lose their owner and keep working. The exception is a banned account, whose keys are revoked in the same transaction (see `src/modules/api-keys/services/api-keys.ts`).
- The `onRegistered` hook mirrors the pattern `src/modules/account/module.ts`'s `registerAuthResolver` establishes.
