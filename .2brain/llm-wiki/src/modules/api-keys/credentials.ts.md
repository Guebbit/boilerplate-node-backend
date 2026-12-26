---
source: src/modules/api-keys/credentials.ts
source_sha256: 51e491792c00b1cd1b1228cfbc7df2de962d932cdb0700c29aa0bb497cf9b2d5
context_sha256: 683e0597b8ee6e546b882fbd103e0cd7dba94a5e7115f38607a2df86a647f0cb
generated_at: 2026-12-25T00:14:58.179321+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/api-keys/credentials.ts

## Purpose
Thin API-key-specific wrapper around the generic opaque-credential primitives. It handles the hashing half of a credential's lifecycle: minting, parsing a presented token, and verifying it against a stored hash. Storage is a one-way sha256 hash, not encryption. The secret is high-entropy (`randomBytes(32)`), so bcrypt/argon2-style stretching would add cost without adding security.

## Key elements
- `MintedApiKey`: type alias for `MintedCredential`. It holds the plaintext, which is shown to the caller exactly once, and the values to store.
- `mintApiKey()`: mints a credential of the form `sk_<prefix>_<secret>` by calling `mintOpaqueCredential(API_KEY_TOKEN_PREFIX)`.
- `parseApiKeyToken(token)`: returns `{ publicPrefix }` for a presented `Authorization` value, or `undefined` if it isn't one of our `sk_` keys.
- `verifyApiKey(plaintext, storedHash)`: returns a boolean for whether the plaintext hashes to the stored hash.
- `displayIdOf(publicPrefix)`: returns `sk_<publicPrefix>`, the display-safe identifier. It is used for the audit trail's `actorCredentialId` and anywhere else a key needs a name without exposing the secret.

## Relationships
- `@kernel/authentication` (`src/kernel/authentication.ts`): supplies `API_KEY_TOKEN_PREFIX`, which every function here uses.
- `@infrastructure/security/opaque-credential` (`src/infrastructure/security/opaque-credential.ts`): supplies `mintOpaqueCredential`, `parseOpaqueCredential`, `verifyOpaqueCredential` and the `MintedCredential` type. This file only binds them to the API-key prefix.
- The module's `services/` files (`api-keys.ts`, `notices.ts`, `resolver.ts`) are graph neighbors. Their exact use of these helpers isn't visible from this file.
- Tests (the integration and contract tests, `tests/support/credentials.ts`) and `scenarios/api-keys.ts` are also neighbors.

## Notes
- The prefix is stored and indexed. Verification is therefore one indexed lookup rather than a collection scan.
- The prefix is not secret, so showing it in a display column leaks nothing.
- `displayIdOf` deliberately uses the prefix and never the database `_id`, so operators recognise a key by the same string that requests present and lists show.
- The header comment cites `hashToken` (`@infrastructure/security/hash-token`), which `src/modules/account/services/tokens.ts` uses, as the precedent for this hashing choice. It also points to `docs/understand/security.md#machine-to-machine-credentials`.
