---
source: src/modules/account/scripts/corpus-digest.ts
source_sha256: 3cdda19e3c43db5331c3ef5211bfcdf0a433264c857479b1a37822dab133db03
context_sha256: 638ca9e7dca461e0c8e84eaff9628249de4738af22b47098cd562a55137b6a8c
generated_at: 2026-12-14T11:18:02.551477+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/scripts/corpus-digest.ts

## Purpose
Integrity check for a downloaded corpus. It refuses any bytes whose SHA-256 digest doesn't match a pinned value. It lives in its own file because `refresh-breached-passwords.ts` runs on import, and tests need to load this check without a network or a database.

## Key elements
- `assertCorpusDigest(bytes, expected, label): void` is the only export.
  - It hashes `bytes` (a `Uint8Array`, the body exactly as received) with SHA-256 via `node:crypto`. It compares the lowercase hex result to `expected`.
  - On a mismatch it throws an `Error`: `<label>: SHA-256 is <actual>, expected <expected>. Refusing the corpus.`
  - `label` names what was downloaded, and it only appears in the error message.

## Relationships
- `src/modules/account/scripts/refresh-breached-passwords.ts` is the sibling script that downloads the corpus. The module doc says this check was split out of it because that script runs on import.
- `src/modules/account/tests/unit/corpus-digest.test.ts` is the unit test. It can import this file without a network or database.

## Notes
- The comparison is a plain string `!==`. `expected` must be lowercase hex, since an uppercase digest would fail even when the bytes are correct.
- The check throws instead of returning a boolean. A moved, truncated or tampered corpus must never be filtered into the committed list, so callers should let the error stop the run.
