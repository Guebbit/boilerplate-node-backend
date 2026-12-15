---
source: src/modules/api-keys/tests/integration/api-keys.test.ts
source_sha256: 7835ee565072c2f1bba2a56f7a85006cfe9ea86a6ed44e45f25235ce0570820d
context_sha256: 1bb2e79b0f65abeeb7c48a4db81e725929f3862646a001257828ed4a3b895ac4
generated_at: 2026-12-14T11:47:34.522759+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/api-keys/tests/integration/api-keys.test.ts

## Purpose
Integration test suite for the API-keys module, run against a real test database. It verifies that a credential holds only a subset of its minter's permissions. That rule is enforced at mint time (`isMintable` in `src/modules/api-keys/services/api-keys.ts`) and re-checked at every use through the credential resolver, using what the minter holds *now*. A mocked repository could only prove the mint-time half.

## Key elements
- **`mockOutbox` and the `jest.mock` of `@infrastructure/adapters/mailer`**: `enqueueEmail` is replaced rather than spied on, because `jest.spyOn` can't redefine a namespace import's getter under the mutation run's swc transform. Queued mails are collected in the outbox. The `mock*` prefix is required because `jest.mock` is hoisted.
- **`setupTestDb()`**: sets up the test database.
- **`apiKeysModule.onRegistered?.()`**: called at module level. It registers the credential resolver, which is what makes `resolveCredential` answer anything.
- **`IN_A_WEEK`**: a valid expiry timestamp, one week out.
- **`createRealUser(id)`**: persists a user through `userRepository`, so a test can change the user's role between mint and use.
- **`makeArmedAdmin(userId)`**: seeds a tenant `admin` membership and arms an authenticator. A staff role grants nothing until an authenticator is armed, and a key borrows the minter's staff rules only while one is.
- **`contextFor(userId, permissions)`**: builds a `TenantCallerContext` for `mint`, using the real user id and the given permissions.
- **`describe('mint — the subset boundary')`**: `mint` returns a 422 failure in three cases:
  - the caller doesn't hold the permission;
  - the permission has a step-up tier (`delete:User`);
  - no credential route asks for it (`read:Stats` is `credential: false`).

  It succeeds when every requested key is held, and returns a plaintext `sk_…` secret. A wildcard holder can mint a key naming one specific permission.
- **`describe('an own-rows rule is not a staff rule')`**: minting `display:Locale` is refused for a minter who holds only `read:Locale`. A minted `display:Locale` shrinks to nothing once its minter loses their staff role.
- **`describe('the credential-resolve path …')`**: re-flooring at use time.
  - Demoting the minter via `accessService.revokeRole` shrinks the key's permissions without touching the key document.
  - Deactivating the minter makes both `credentialOf` and `resolveCredential` return a miss (a falsy result and `{ miss: 'suspended', credentialId }` respectively). The test also reads the stored key with `apiKeyRepository.findById` and reactivates the user. A `credentialId` of `secret.slice(0, 11)` appears in the assertion.
  - The visible part of the file ends partway through this case.

## Relationships
- Calls `mint` and `revoke` from `src/modules/api-keys/services/api-keys.ts`, plus `apiKeyRepository` (`src/modules/api-keys/repository.ts`) and `mintApiKey` (`src/modules/api-keys/credentials.ts`).
- Imports `apiKeysModule` from `src/modules/api-keys/module.ts` and calls its `onRegistered` hook.
- Uses `resolveCredential` from `src/kernel/authentication.ts` for the miss path. It uses `keysInScope` from `src/kernel/permissions.ts` to build the caller permission sets.
- Imports `registerModules` from `src/kernel/registry.ts` and `resetDomainEvents` / `emitDomainEvent` from `src/kernel/events.ts`. It also imports `enabledModules` from `src/modules.ts`, `ACCOUNT_SESSIONS_REVOKED` from `src/modules/account/index.ts`, and `logger` from `src/infrastructure/adapters/logger.ts`. The visible portion doesn't show how these are used.
- Uses `accessService` (`src/modules/access/index.ts`) for `revokeRole`, and `seedMembership` from `src/modules/access/tests/factories.ts` for role setup.
- Uses `userRepository` and `userService` from the users module, and the shared `@tests/*` helpers (`setup-test-db`, `callers`, `credentials`, `authenticator`).

## Notes
- The header comment refers to `src/modules/api-keys/services/resolver.ts` and its `CredentialResolver`. That file isn't among the listed neighbors.
- Several tests throw `setup failed: mint was refused` if a setup mint unexpectedly fails. This separates setup failures from assertion failures.
