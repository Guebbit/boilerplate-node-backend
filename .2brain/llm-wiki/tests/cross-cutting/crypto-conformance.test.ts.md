---
source: tests/cross-cutting/crypto-conformance.test.ts
source_sha256: a66fe3563c7acdd0dc0959e0e3dde507ce29ec7d02c0784b065157f9b931397a
context_sha256: 062b2071df8b31cfce6fb0cf0773d9a51656eb2f2b9f886004b04e54fe420db3
generated_at: 2026-12-14T12:56:05.091638+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/crypto-conformance.test.ts

## Purpose
Conformance test that runs the shared cases in `shared/cases/crypto.cases.yaml` against this repository's crypto primitives: pseudonyms, HKDF subkeys and versioned secrets. The same cases are run by the PHP twin, so both implementations must give identical answers.

## Key elements
- `cryptoCase`: a zod discriminated union on `kind`. Each variant extends `caseBase` from the shared test support.
  - `pseudonym`: `root`, `purpose` (`log`, `rate-limit` or `idempotency`), `value` and the expected `digest`.
  - `subkey`: `root`, `info` and the expected `key`.
  - `key-label`: a `key` string and the expected `label`.
  - `decrypt`: `ring` (an array of strings), `purpose` (`pii`, `totp` or `webhook-secret`), `aad`, the `stored` ciphertext and `expect`.
- `describeCases('crypto', cryptoCase, ...)`: loads and validates the cases, then runs a switch on `kind` for each one:
  - `pseudonym`: sets `NODE_PSEUDONYM_KEY` to `root` with `setEnvironment`, then expects `pseudonymise(purpose, value)` to equal `digest`.
  - `subkey`: expects `deriveSubkey(root, info).export().toString('hex')` to equal `key`.
  - `key-label`: expects `parseVersionedKeyRing(key)[0].version` to equal `label`.
  - `decrypt`: joins `ring` with commas and parses it with `parseVersionedKeyRing`. It then calls `decryptVersionedSecret(stored, ring, { purpose, aad }, 'shared case')`. If `expect` is `'reject'`, the call must throw. Otherwise the result must equal `expect`.

## Relationships
- `src/infrastructure/security/pseudonymise.ts`: provides `pseudonymise`, which the `pseudonym` cases test.
- `src/infrastructure/security/subkey.ts`: provides `deriveSubkey`, which the `subkey` cases test.
- `src/infrastructure/security/versioned-secret.ts`: provides `parseVersionedKeyRing` and `decryptVersionedSecret`, used by the `key-label` and `decrypt` cases.
- `tests/support/cases.ts`: provides `caseBase` and `describeCases`, the shared case schema and runner.
- `tests/support/environment.ts`: provides `setEnvironment`, used to set the pseudonym root key.

## Notes
- The file has no case data of its own. Add or change cases in the shared YAML so both implementations stay in step.
- The string `'reject'` is a reserved `expect` value in `decrypt` cases. It means decryption must throw, so it can't be used as an expected plaintext.
- Only `pseudonym` cases set the environment. The other kinds pass their inputs directly.
