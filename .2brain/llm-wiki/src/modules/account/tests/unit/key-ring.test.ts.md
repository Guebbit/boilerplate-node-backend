---
source: src/modules/account/tests/unit/key-ring.test.ts
source_sha256: 40d338fcb267fdba5b8586deebb878594e028b9bae75525af9dd84bb1194c148
context_sha256: 4a7620757e4565e4a52978857edc57dddad04b3b9062157d38af9998c39b2cbd
generated_at: 2026-12-14T11:40:17.014986+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/unit/key-ring.test.ts

## Purpose
Unit tests for the pure `kid` (key ID) math in `src/modules/account/session/key-ring.ts`, which the JWT verification code checks tokens against. The file covers only key-ID derivation and lookup. Signing is deliberately excluded and is tested in `session-jwt.test.ts` against the real library.

## Key elements
- **`keyId` tests**
  - The same secret always yields the same ID.
  - Distinct secrets yield distinct IDs. This is the property a ring depends on: if two members collided, a token signed with one could verify against the other.
- **`keyForId` tests** (using the ring `['newest-secret', 'oldest-secret']`)
  - Returns the ring member that a `kid` names.
  - Returns the same member after the ring is reordered or its oldest entry is dropped. This guards against a positional scheme silently repointing an existing token's `kid` at a different key.
  - Returns `undefined` for a `kid` that names no current member, such as a retired secret. The caller turns this into a rejection rather than a crash.
  - Returns `undefined` for an absent (`undefined`) `kid`. It does not default to `ring[0]`, so a token with no `kid` can't pass as signed by the newest secret.

## Relationships
- Imports `keyId` and `keyForId` from `src/modules/account/session/key-ring.ts`, the only module under test. It uses no mocks.

## Notes
- `keyForId` returns `undefined` in two cases: the `kid` is unknown, and the `kid` is missing. Both are asserted explicitly, so the safe behavior is locked in.
- The test names say that `kid` is derived from the secret's content, not its position in the ring.
