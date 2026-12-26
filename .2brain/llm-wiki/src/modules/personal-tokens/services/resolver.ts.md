---
source: src/modules/personal-tokens/services/resolver.ts
source_sha256: 57e2bfe77563ce5391eb3c51f27285873e5d82dc284af197711bf3e659d9a073
context_sha256: 5cc9870349f23e0e0a3f7dcf5bcbf874adacf8d30b1af6a095871f92d14bc3bd
generated_at: 2026-12-25T00:29:15.436546+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/personal-tokens/services/resolver.ts

## Purpose
This file is the `CredentialResolver` that the personal-tokens module installs into `src/kernel/authentication.ts` for kind `personal_token`. It turns a presented `pat_…` bearer string into the token and the person it acts for. It does not decide what the token may do. The kernel builds the request context from the returned owner and caps the token at the owner's rules.

## Key elements
- **`fromBearerToken(token)`** is the only export. It returns `Promise<Resolution<ResolvedCredential>>`. Every refusal resolves as a `{ miss }` and nothing throws. The steps are:
  1. Parse the token. If parsing fails, the result is `malformed`.
  2. Look up an active row by public prefix. If none is found, `missFor` decides the miss.
  3. Verify the secret against the stored hash. A mismatch is `invalid_signature`.
  4. Load the owner with `ownerContextOf`. A missing owner is `suspended` and names the token.
  5. On success, return `{ ok: { kind: 'personal_token', owner, permissions: row.permissions, credentialId } }`.
- **`missFor(token, publicPrefix)`** is a private helper. It looks up any row (active or retired) by prefix. A missing row or a wrong secret gives `invalid_signature`. A matching secret on a retired row gives `revoked` (if `revokedAt` is set) or `expired`, with `credentialId` attached.
- **`LAST_USED_THROTTLE_MS`** is 60,000 ms. It limits how often `lastUsedAt` is re-stamped.

## Relationships
- **`../credentials`** (`src/modules/personal-tokens/credentials.ts`): supplies `parsePersonalToken`, `verifyPersonalToken` and `displayIdOf`. The last one produces the `credentialId`.
- **`../repository`** (`src/modules/personal-tokens/repository.ts`): `personalTokenRepository` provides `findActiveByPrefix`, `findAnyByPrefix` and `touchLastUsed`.
- **`src/modules/account/friends/personal-tokens.ts`**: `ownerContextOf` resolves the owner from the token row's user. It returns a falsy value when the owner may not authenticate.
- **`src/kernel/authentication.ts`**: this file imports only the `Resolution` and `ResolvedCredential` types. The module registers the resolver with the kernel, and the module wiring is outside this file.
- **`src/infrastructure/adapters/logger.ts`**: used to `warn` when the last-used stamp fails.

## Notes
- **Indistinguishable misses:** a nonexistent token and a wrong secret both return `invalid_signature`, so a guessed prefix cannot be told apart from a never-issued one. `revoked` and `expired` are only revealed when the presented secret matches the retired row.
- **Suspended owners:** a banned, removed or deletion-pending owner gives `suspended`, and an unban restores the token.
- **Throttled stamping:**
  - `lastUsedAt` is stamped at most about once a minute, when it is missing or at least 60 s old.
  - Requests already in flight when the minute ends may each write once.
  - The stamp is fire-and-forget (`void … .catch`). Failures are logged and never affect the result.
  - It updates only the token's `lastUsedAt`, never the owner's activity. This keeps a long-running script from holding an account out of the inactivity sweep.
- Further background is in `docs/modules/personal-tokens.md#the-token`.
