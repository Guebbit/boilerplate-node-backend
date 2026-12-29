---
source: src/modules/personal-tokens/credentials.ts
source_sha256: 830c0536a8d227c660d57eaca3a5e89928bb3831a6f0ef68182411cb7bc77a5b
context_sha256: 0bbaaded3f0d9304befb5c14f50e1f6f03511110423ef569581841c6c46ae212
generated_at: 2026-12-29T06:32:24.006680+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/personal-tokens/credentials.ts

## Purpose
Thin wrapper that mints and verifies `pat_…` personal tokens. It reuses the generic opaque-credential (`sk_…`-style) machinery from `@infrastructure/security/opaque-credential` and binds it to this module's `PERSONAL_TOKEN_PREFIX`.

## Key elements
- `mintPersonalToken()`: calls `mintOpaqueCredential(PERSONAL_TOKEN_PREFIX)` to produce `pat_<prefix>_<secret>`. The plaintext is shown once. The sha256 hash and the public prefix are what get stored.
- `parsePersonalToken(token)`: calls `parseOpaqueCredential` with the prefix. It returns `{ publicPrefix }`, or `undefined` if the value isn't a `pat_` token of this module.
- `verifyPersonalToken(plaintext, storedHash)`: returns a boolean for whether the plaintext hashes to the stored hash. It delegates to `verifyOpaqueCredential`.
- `displayIdOf(publicPrefix)`: returns `PERSONAL_TOKEN_PREFIX + publicPrefix`. This is the display-safe token id shown in lists and carried as the audit trail's `actorCredentialId`.

## Relationships
- `src/infrastructure/security/opaque-credential.ts`: provides the mint, parse and verify primitives that every function here wraps.
- `src/kernel/authentication.ts`: supplies the `PERSONAL_TOKEN_PREFIX` constant.
- `src/modules/personal-tokens/services/personal-tokens.ts` and `services/resolver.ts`: sibling services in the module, related to this file in the dependency graph.
- `tests/unit/credentials.test.ts` and `tests/integration/resolver.test.ts`: tests related to this file in the graph.

## Notes
- Only the hash and public prefix are stored. The full plaintext can't be recovered after minting.
- The module doc points to `docs/modules/personal-tokens.md#the-token` for more detail.
