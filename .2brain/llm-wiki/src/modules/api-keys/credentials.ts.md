---
source: src/modules/api-keys/credentials.ts
source_sha256: 51e491792c00b1cd1b1228cfbc7df2de962d932cdb0700c29aa0bb497cf9b2d5
context_sha256: 6c2d10f9c64f7b8a4f593cfcf5004a39f6a0ccdcf95b701d3caf398bc6dcd699
generated_at: 2026-12-29T06:27:43.297906+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/api-keys/credentials.ts

## Purpose
Thin API-key-specific wrapper around the generic opaque-credential primitives. It covers the one-way hashing half of a credential's lifecycle: minting a key, parsing a presented token, and verifying it against a stored hash. Storage is sha256, not encryption. Keys are high-entropy (`randomBytes(32)`), so slow hashes like bcrypt or argon2 would add per-request latency without adding security. The file follows the precedent set by `hashToken`, which `account/services/tokens.ts` already uses.

## Key elements
- `MintedApiKey`: type alias for `MintedCredential`. It holds the plaintext, which is shown to the caller exactly once, and the values to store.
- `mintApiKey()`: mints a credential in the form `sk_<prefix>_<secret>` by calling `mintOpaqueCredential(API_KEY_TOKEN_PREFIX)`.
- `parseApiKeyToken(token)`: returns `{ publicPrefix }`, or `undefined` if the token is not one of our `sk_` keys.
- `verifyApiKey(plaintext, storedHash)`: returns a boolean for whether the plaintext hashes to the stored hash.
- `displayIdOf(publicPrefix)`: returns `API_KEY_TOKEN_PREFIX + publicPrefix`. This is the display-safe identifier used for the audit trail's `actorCredentialId` and wherever else a key needs a name.

## Relationships
- `@infrastructure/security/opaque-credential` (`src/infrastructure/security/opaque-credential.ts`): provides `mintOpaqueCredential`, `parseOpaqueCredential`, `verifyOpaqueCredential` and the `MintedCredential` type. This file only binds them to the API-key prefix.
- `@kernel/authentication` (`src/kernel/authentication.ts`): supplies `API_KEY_TOKEN_PREFIX`.
- `src/modules/api-keys/services/api-keys.ts`, `services/notices.ts` and `services/resolver.ts`: sibling services in the module that sit next to this file in the dependency graph.
- Tests: `tests/unit/credentials.test.ts` covers this file directly. The contract and integration tests under `src/modules/api-keys/tests/` and the helper `tests/support/credentials.ts` are also linked to it in the graph.

## Notes
- The public prefix is stored and indexed. It is not secret, so it can be shown in a display column. Because it is indexed, verification is one indexed lookup instead of a collection scan.
- `displayIdOf` is deliberately not the database `_id`. Operators recognise a key by its prefix, the same string a request presents and a list shows.
- The plaintext is not recoverable after minting. Credentials are verified, never re-signed with.
