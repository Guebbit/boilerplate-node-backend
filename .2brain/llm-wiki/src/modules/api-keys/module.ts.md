---
source: src/modules/api-keys/module.ts
source_sha256: 943893df26ac102f8d691b4a6bfc1ec6300402740c6d757365d81fa3e690947f
context_sha256: 9182928571fcc0df64230ca03dd6f5f6ea4a85ed976a2a1310cc70cc45dd783d
generated_at: 2026-12-14T11:45:37.149824+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/api-keys/module.ts

## Purpose
Module manifest for `api-keys`, the machine-to-machine credentials feature (mint, list, revoke, and authenticating requests with `sk_...` bearer tokens). It wires the module's routes, event subscriptions, credential resolver, locales/templates, and personal-data handling into the kernel registry. The module owns the `apikeys` collection outright; no other module reads or writes it.

## Key elements
- **Default export** (`satisfies AppModule`): the manifest.
  - `name: 'api-keys'`.
  - `mounts`: the `router` from `./routes` at `/api-keys`.
  - `onRegistered`, `subscribe`, `locales`, `templates`, and `personalData` hooks.
- **`credentialResolver`**: a single module-lifetime object, `{ fromBearerToken }`. It is created once because registering a fresh object each time would trip the kernel's two-sign-in-modules throw. Registering the same object again is a no-op.
- **`onRegistered`**: calls `registerCredentialResolver(credentialResolver)`. This runs only once the module is known to be enabled. Registering at import time would let any import of the file (a type import, a test) enable `sk_...` auth app-wide.
- **`subscribe`**: registers two domain-event handlers. Both call `revokeAllMintedBy(userId, ...)`.
  - `ACCOUNT_SESSIONS_REVOKED` passes the event's `reason`.
  - `ACCOUNT_AUTHENTICATOR_REMOVED` passes the fixed reason `'authenticator-removed'`.
- **`personalData`**: one section, `apiKeys`.
  - `collect` returns `findOwnApiKeys(subject.userId)`.
  - `erase` calls `apiKeysDeleteByUserId(userId, session)` inside the account-erasure transaction.
- **`locales` / `templates`**: paths to the `locales` and `templates` directories beside the file.

## Relationships
- `src/kernel/registry.ts`: supplies the `AppModule` type that the manifest must satisfy.
- `src/kernel/authentication.ts`: supplies `registerCredentialResolver`. This is the same "module fills a kernel port" pattern as `src/modules/account/module.ts`'s `registerAuthResolver`.
- `src/kernel/events.ts`: supplies `onDomainEvent`, used for the subscriptions.
- `src/modules/account/index.ts`: supplies the `ACCOUNT_SESSIONS_REVOKED` and `ACCOUNT_AUTHENTICATOR_REMOVED` event constants. `account` only announces these events and knows nothing about keys.
- `src/modules/api-keys/routes.ts`: provides the `router` mounted at `/api-keys`.
- `src/modules/api-keys/services/resolver.ts`: provides `fromBearerToken`.
- `src/modules/api-keys/services/api-keys.ts`: provides `findOwnApiKeys`, `apiKeysDeleteByUserId`, and `revokeAllMintedBy`.
- Integration tests in `src/modules/api-keys/tests/integration/` cover this wiring: activity, API-key lifecycle, global-limit refund, revocation by account events, revocation on authenticator removal, and the sessions-revoked outbox.

## Notes
- A key outlives every session, which is why session-ending events explicitly revoke the keys the person minted.
- The erase hook exists because the credential resolver already refuses keys of a deleted user, but without it the rows would outlive the account.
- `src/modules/access/module.ts` is a graph neighbor, but this file has no visible direct interaction with it.
