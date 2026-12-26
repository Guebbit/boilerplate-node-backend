---
source: src/modules/personal-tokens/credentials.ts
source_sha256: 830c0536a8d227c660d57eaca3a5e89928bb3831a6f0ef68182411cb7bc77a5b
context_sha256: 72381f2cb20e7d2330658d63638d25d82f37546de3587f5054b4f15a97b1745f
generated_at: 2026-12-25T00:27:14.125612+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/personal-tokens/credentials.ts

## Purpose
Thin wrapper that mints, parses, and verifies personal access tokens of the form `pat_<prefix>_<secret>`. It reuses the generic `sk_…` opaque-credential machinery from `@infrastructure/security/opaque-credential`, supplying this module's `PERSONAL_TOKEN_PREFIX`.

## Key elements
- `mintPersonalToken()` – calls `mintOpaqueCredential(PERSONAL_TOKEN_PREFIX)` and returns its result. Per the doc comment, the plaintext is shown once, and only the sha256 and the public prefix are stored.
- `parsePersonalToken(token)` – returns `{ publicPrefix }`, or `undefined` if the value is not a `pat_` token of ours.
- `verifyPersonalToken(plaintext, storedHash)` – returns a boolean for whether the plaintext hashes to the stored hash. It delegates to `verifyOpaqueCredential` and doesn't use the prefix.
- `displayIdOf(publicPrefix)` – returns `PERSONAL_TOKEN_PREFIX + publicPrefix`. This is the display-safe token id shown in lists and carried as `actorCredentialId` in the audit trail.

## Relationships
- `src/kernel/authentication.ts` supplies `PERSONAL_TOKEN_PREFIX`.
- `src/infrastructure/security/opaque-credential.ts` provides the mint, parse, and verify implementations that every export here delegates to.
- `src/modules/personal-tokens/services/personal-tokens.ts` and `src/modules/personal-tokens/services/resolver.ts` are neighbors in the graph and are presumably the consumers of these helpers.
- `src/modules/personal-tokens/tests/unit/credentials.test.ts` and `src/modules/personal-tokens/tests/integration/resolver.test.ts`, plus `scenarios/personal-tokens.ts`, are also neighbors, and they likely cover or exercise this file.

## Notes
- This file holds no hashing or token-format logic of its own. The format and verification behavior live in the infrastructure module.
- `mintPersonalToken`'s return type is inferred from `mintOpaqueCredential`, so changes to that return shape flow through automatically.
- The module header points to a `personal-tokens.md` doc (section `#the-token`) for background.
