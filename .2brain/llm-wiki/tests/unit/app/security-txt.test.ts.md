---
source: tests/unit/app/security-txt.test.ts
source_sha256: 1450a894db29eca81fc86dafd90ae0e4dedf99bd3011248c9be1497ad70028ae
context_sha256: 13b3815da389fbb1e26ee71f4612e5cb176ab0477c6fe0ac009665b2c8f8465b
generated_at: 2026-12-14T08:54:19.026970+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/app/security-txt.test.ts

## Purpose
Unit tests for `buildSecurityTxt`, the pure function that renders the body of `/.well-known/security.txt` from environment-style settings and a clock instant. It pins down when the file is published, which fields it contains, and how expiry is handled (per RFC 9116).

## Key elements
- `NOW` — fixed `Date` (`2026-09-29T00:00:00Z`) passed as the clock so expiry checks are deterministic.
- `describe('buildSecurityTxt')` — the test cases, each covering one behavior:
  - Returns `undefined` when `NODE_SECURITY_CONTACT` is not set.
  - Returns `undefined` when `NODE_SECURITY_EXPIRES` is missing or unparseable (e.g. `'soon'`), since RFC 9116 requires `Expires`.
  - With contact and expires set, outputs exactly `Contact`, `Expires` (normalized to ISO, e.g. `2027-01-01` becomes `2027-01-01T00:00:00.000Z`), and `Preferred-Languages: en`, one per line with a trailing newline. Unset optional fields are omitted.
  - Returns `undefined` once `Expires` is in the past. Expiring at exactly the current instant also counts as expired.
  - Expiry is evaluated against the `Date` passed on each call. One second before expiry the result is defined, and one second after it is `undefined`.
  - `NODE_SECURITY_POLICY_URL` adds a `Policy:` line. `NODE_URL` adds `Canonical: <NODE_URL>/.well-known/security.txt`, and the trailing slash on `NODE_URL` does not produce a double slash.

## Relationships
- Imports `buildSecurityTxt` from `@app/security-txt` (`src/app/security-txt.ts`), the only unit under test. The tests call it directly with a settings object and a `Date`, so no HTTP layer or environment is involved.

## Notes
- The function takes the clock as an argument, which is why the tests need no fake timers.
- An expired or incomplete configuration yields `undefined` rather than a partial file. A caller presumably treats this as "do not serve", but that behavior is not covered here.
