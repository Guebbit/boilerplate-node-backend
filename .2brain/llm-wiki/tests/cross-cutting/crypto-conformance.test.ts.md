---
source: tests/cross-cutting/crypto-conformance.test.ts
source_sha256: a66fe3563c7acdd0dc0959e0e3dde507ce29ec7d02c0784b065157f9b931397a
context_sha256: 062b2071df8b31cfce6fb0cf0773d9a51656eb2f2b9f886004b04e54fe420db3
generated_at: 2026-12-14T08:28:57.456492+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/crypto-conformance.test.ts

## Purpose
Conformance test that runs the shared case file `shared/cases/crypto.cases.yaml` against this repository's crypto primitives: pseudonyms, HKDF subkeys and versioned secrets. The same cases are meant to be answered identically by the PHP twin, so the two implementations stay interoperable.

## Key elements
- `cryptoCase`: a zod discriminated union on `kind`, extending the shared `caseBase`. Variants:
  - `pseudonym`: `root`, `purpose` (`log` | `rate-limit` | `idempotency`), `value`, expected `digest`.
  - `subkey`: `root`, `info`, expected `key`.
  - `key-label`: `key`, expected `label`.
  - `decrypt`: `ring` (array of strings), `purpose` (`pii` | `totp` | `webhook-secret`), `aad`, `stored`, `expect`.
- `describeCases('crypto', cryptoCase, ...)`: registers one test per case and switches on `kind`:
  - `pseudonym`: sets `NODE_PSEUDONYM_KEY` to `root` via `setEnvironment`, then checks `pseudonymise(purpose, value)` equals `digest`.
  - `subkey`: checks `deriveSubkey(root, info).export().toString('hex')` equals `key`.
  - `key-label`: checks that the first entry of `parseVersionedKeyRing(key)` has a `version` equal to `label`.
  - `decrypt`: joins `ring` with commas, parses it with `parseVersionedKeyRing`, and calls `decryptVersionedSecret(stored, ring, { purpose, aad }, 'shared case')`. If `expect` is `'reject'` it asserts a throw; otherwise it asserts the plaintext equals `expect`.

## Relationships
- `src/infrastructure/security/pseudonymise.ts`: provides `pseudonymise`.
- `src/infrastructure/security/subkey.ts`: provides `deriveSubkey`.
- `src/infrastructure/security/versioned-secret.ts`: provides `decryptVersionedSecret` and `parseVersionedKeyRing`.
- `tests/support/cases.ts`: provides `caseBase` and `describeCases`, which load and run the shared YAML cases.
- `tests/support/environment.ts`: provides `setEnvironment`, used to set the pseudonym root key.

## Notes
- Imports use the `@tests/environment` and `@tests/cases` aliases, which resolve to the `tests/support` files above.
- In `decrypt` cases, the literal `expect: 'reject'` means the decryption must throw, so a plaintext of `"reject"` can't be expressed.
- Only the pseudonym case sets environment state, so its root key comes from the case, not from ambient config.
