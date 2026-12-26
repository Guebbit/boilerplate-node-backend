---
source: tests/support/credentials.ts
source_sha256: ecfa5139131c227fc640b2600dc4d103d9650eb9870217e2df66515f85db3e14
context_sha256: aa059640bea408d11b51ed74a44050d442946a8f5eeda1add22fc80103340969
generated_at: 2026-12-25T00:51:40.461121+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/credentials.ts

## Purpose
Test helpers that produce real bearer credentials (`sk_...` API keys and `pat_...` personal tokens) for tests that drive the mounted request chain. Secrets come from the real `mint` and `create` paths, not fixtures, so `resolveCredential` recognises them and the minter genuinely holds the permissions being granted. The file also has helpers to inspect the resulting key.

## Key elements
- `credentialHolding(permissions)`:
  - Creates a verified admin user and arms an authenticator app for it.
  - Builds a tenant caller context from the account's current session epoch, using `DEPLOYMENT_TENANT_ID`.
  - Calls `mint` with the name `partner integration` and a 7-day expiry.
  - Returns the plaintext secret, and throws `mint failed in test setup` if minting fails.
- `personalTokenHolding(permissions, role = 'customer')`:
  - Creates a verified user with a per-role email and username (`token-owner-<role>`).
  - Arms an authenticator for any non-`customer` role.
  - Creates the token via `personalTokenFor`.
  - Returns `{ userId, secret }`.
- `credentialOf(secret)`: runs `resolveCredential('api_key', secret)` and returns the `ResolvedApiKey`, or `undefined` if the credential was refused or is not the `api_key` kind.
- `ownerOfCredential(secret)`: returns the key row's `createdByUserId`. It throws if the key has no row or no owner.
- `idOfCredential(secret)`: returns the key row's `_id` as a string, which is what the caller id must equal.
- `rowOf` (not exported): looks up the stored row with `apiKeyRepository.findAnyByPrefix`, using the prefix parsed by `parseApiKeyToken`. It reads the collection directly, not through the resolver.

## Relationships
- Uses `@kernel/authentication` (`resolveCredential`, `ResolvedApiKey`) and `@kernel/access/tenant` (`DEPLOYMENT_TENANT_ID`).
- Uses the api-keys module:
  - `services/api-keys` for `mint`.
  - `repository` for `apiKeyRepository`.
  - `credentials` for `parseApiKeyToken`.
- Uses `@modules/account/domain/epoch` (`epochOf`) to compute the minter's session epoch.
- Uses `@domain-primitives/time` (`DAY_MS`) for the expiry.
- Uses `@modules/personal-tokens/tests/factories` (`personalTokenFor`), `@modules/users/tests/factories` (`createUser`, `userRepository`) and the sibling `./authenticator` (`armAuthenticator`).
- Is consumed by the api-keys integration tests (`api-keys`, `global-limit-refund`, `owner-changes`, `revoked-by-account`, `sessions-revoked-outbox`), the audit-logs contract test and the locales API contract test.

## Notes
- The minter's staff role only counts when an authenticator app is armed. `armAuthenticator` runs before the session epoch is read, so the epoch matches the one the signed-in session would carry.
- The caller's `tenantId` is `DEPLOYMENT_TENANT_ID` and not `TEST_TENANT_ID`, because `createUser` writes the membership under that tenant.
- A key acts as itself. Its owner is the row's `createdByUserId`, not the caller id, and the caller id should equal `idOfCredential`.
- `personalTokenHolding` uses a distinct email per role so it does not collide with a test that also signs in as the default `user`.
