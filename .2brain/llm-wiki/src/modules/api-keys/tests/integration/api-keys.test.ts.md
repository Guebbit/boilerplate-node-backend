---
source: src/modules/api-keys/tests/integration/api-keys.test.ts
source_sha256: 949db4de853f19f24c2c6ba57de412bbc45800f5dfa56751da94eed6fcc91973
context_sha256: 4eff0421f35ba061e13014e879e9edcbbb402335737e7305be8874634c856e65
generated_at: 2026-12-25T00:18:00.919957+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/api-keys/tests/integration/api-keys.test.ts

## Purpose
Integration suite for the api-keys module, run against a real test database. Its central claim is that the rule "a credential holds a subset of the minter's permissions, never more" is enforced once, at mint time. After that, a key acts as itself with fixed rules. A change to its owner's role does not re-floor it, and the suite checks this through the real `resolveCredential` path.

## Key elements
- **Module-level setup**
  - `setupTestDb()` provisions the DB.
  - `apiKeysModule.onRegistered?.()` registers the credential resolver, as a real boot does. Without it, `resolveCredential` answers nothing.
- **Mocks**
  - `@infrastructure/observability/audit` is replaced by `auditPortMock()` from `@tests/ports`, so `observePort` can hand out a plain `jest.fn()`.
  - `@infrastructure/adapters/mailer` has `enqueueEmail` replaced (not spied on). It pushes each call into `mockOutbox`. The `mock` prefix is required because `jest.mock` is hoisted.
- **Helpers**
  - `createRealUser(id)` persists a user through `userRepository`.
  - `makeArmedAdmin(userId)` seeds a tenant `admin` membership and arms an authenticator. A staff role grants nothing until one is armed.
  - `contextFor(userId, permissions)` builds a `TenantCallerContext` with the given permissions.
  - `eventually(done)` polls for up to about 2 seconds, for side effects the code under test does not await.
  - `IN_A_WEEK` is a valid expiry for mints.
- **`describe('mint — the subset boundary')`** checks that `mint` returns 422 for:
  - a permission the caller does not hold;
  - a permission with a step-up tier (`delete:User`);
  - a permission no credential route asks for (`read:ApiKey`, which is `credential: false`);
  - `read:Account` and `write:Account`, even when held, because a key is a machine and not the person.

  It also checks that mint succeeds when every requested key is held, that the plaintext secret starts with `sk_`, and that a wildcard holder can mint a key naming one specific permission.
- **`describe('an own-rows rule is not a staff rule')`**
  - A minter holding only `read:Locale` cannot mint `readAll:Locale`.
  - A minted `readAll:Locale` survives its minter's loss of the staff role.
- **`describe('the credential-resolve path — fixed at creation, never re-floored')`**
  - Uses `credentialOf(secret)` to show a key keeps its permissions after its minter is demoted by revoking their role. The stored rules in `apiKeyRepository` are unchanged.
  - A test begins asserting that the caller id is the key's own id, not its creator's. The rest is not shown.

## Relationships
- `src/modules/api-keys/module.ts` is imported and its `onRegistered` hook is run.
- `src/modules/api-keys/repository.ts` (`apiKeyRepository`) is used to check stored permissions.
- `src/modules/api-keys/credentials.ts` supplies `mintApiKey`.
- `src/kernel/permissions.ts` supplies `keysInScope`, which builds permission sets for roles.
- `src/kernel/authentication.ts` supplies `resolveCredential`.
- `src/kernel/registry.ts` supplies `registerModules`.
- `src/kernel/events.ts` supplies `resetDomainEvents` and `emitDomainEvent`.
- `src/modules/access/index.ts` supplies `accessService`, used for role revocation when demoting minters.
- `src/modules/access/tests/factories.ts` supplies `seedMembership`.
- `src/modules/account/index.ts` supplies `ACCOUNT_SESSIONS_REVOKED`. `src/modules/account/tests/unit/family-liveness.test.ts` is a related neighbor, but the visible portion shows no direct interaction.
- `src/infrastructure/adapters/logger.ts` and `src/infrastructure/observability/audit.ts` are imported. The audit module is mocked.
- `enabledModules` is imported from `src/modules.ts`.

## Notes
- The mailer and audit mocks exist because `jest.spyOn` cannot redefine a namespace import's getter under the mutation run's swc transform (see `tests/support/ports.ts`).
- Several tests set up an admin, mint, then demote by revoking the role. The `customer` role holds none of the api-keys permissions, which is what makes the demotion meaningful.
- Failure assertions follow the pattern `expect(result.success).toBe(false)`, then a `throw` guard, then a check on `result.status`.
