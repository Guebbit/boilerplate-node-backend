---
source: src/modules/personal-tokens/tests/factories.ts
source_sha256: efa45d523457ae6d8eeaa52a9ef09cb826ea338880826088d8050396e1b8cdf4
context_sha256: 56e446aaa6456ebd909f5edf43c0c78a50156aa42a980988306a4553db1203bd
generated_at: 2026-12-29T06:33:55.505527+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/personal-tokens/tests/factories.ts

## Purpose
Test setup helpers for the personal-tokens module. They create a real token through the real `create` service, so tests that drive the mounted chain get a secret that `resolveCredential` recognises. The secret is generated, never hand-written. The file also seeds filler tokens directly into the store.

## Key elements
- **`personalTokensModule`**: re-export of the module's default export from `../module`. It installs the module's resolver, as a real boot does once the module is enabled.
- **`MadeToken`**: interface with `id`, `publicPrefix` and `secret` (the secret to send, plus the row it names).
- **`personalTokenFor(ownerId, permissions, expiresInDays = 7)`**:
  - Looks up the owner with `userRepository.findById` and takes their `tokensValidAfter` time as the session epoch (0 if absent).
  - Builds a `TenantCallerContext` for the owner: `DEPLOYMENT_TENANT_ID`, scope `'tenant'`, the given permissions, not unrestricted, not system, no analytics consent.
  - Calls `create` with the name `'my script'`, the permissions, and an expiry `expiresInDays` days out.
  - Returns `{ id, publicPrefix, secret }`.
  - Throws `Error('create failed in test setup')` if `create` fails or returns no data.
- **`fillLiveTokens(ownerId, count)`**: bulk-inserts `count` live token rows through `personalTokenModel.insertMany`, bypassing `create` because `create` would refuse past the limit. Each row has the deployment tenant, a name `filler N`, a `publicPrefix` made of `filler` followed by the zero-padded index, a placeholder hash `hash-N`, permissions `['read:Locale']`, session epoch 0, and an expiry one day out.

## Relationships
- Calls `create` in `services/personal-tokens.ts` and writes rows with `personalTokenModel` from `model.ts`.
- Re-exports the module from `module.ts`.
- Uses `DEPLOYMENT_TENANT_ID` from `kernel/access/tenant.ts` and `DAY_MS` from `domain-primitives/time.ts`.
- Uses `userRepository` from `@modules/users/tests/factories` to read the owner's session epoch.
- Imported by the contract and integration tests listed as neighbors: `personal-tokens.contract`, `creation-race`, `human-only`, `outcomes`, `personal-token-routes`, `personal-tokens`, `resolver`, `revoked-by-account` and `staff`.

## Notes
- The caller context carries exactly the requested `permissions`, because `create` checks that the owner holds them. A token's effective power at each call is still capped at what the owner holds at that moment.
- `personalTokenFor` only works if the owner exists as a user. A missing owner falls back to epoch 0.
- Filler rows from `fillLiveTokens` use fake hashes, so they cannot authenticate. They only occupy slots against the token limit.
