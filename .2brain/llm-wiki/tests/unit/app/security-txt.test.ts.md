---
source: tests/unit/app/security-txt.test.ts
generated_at: 2026-12-19T06:33:40.786659+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/app/security-txt.test.ts

## Purpose
Unit tests for `buildSecurityTxt`, the pure function that renders the body of a `security.txt` file (RFC 9116, served at the `.well-known` path) from environment-style settings and a supplied clock. The tests pin down when the file is published, which fields it emits, and when it is withheld.

## Key elements
- `NOW`: fixed `Date` (`2026-09-29T00:00:00Z`) passed into every call so expiry checks are deterministic.
- `describe('buildSecurityTxt')` with these cases:
  - Returns `undefined` when `NODE_SECURITY_CONTACT` is not set.
  - Returns `undefined` when `NODE_SECURITY_EXPIRES` is missing or unparsable (e.g. `'soon'`), since RFC 9116 requires `Expires`.
  - With only contact and expires, outputs exactly `Contact`, `Expires` (normalized to ISO, e.g. `2027-01-01` becomes `2027-01-01T00:00:00.000Z`) and `Preferred-Languages: en`, each on its own line ending in `\n`. Unset optional fields are omitted.
  - Returns `undefined` once `Expires` has passed. Expiring at exactly `NOW` counts as expired.
  - Expiry is judged against the date passed as the second argument on each call: just before `Expires` the file is produced, just after it is `undefined`.
  - Adds `Policy:` from `NODE_SECURITY_POLICY_URL`, and `Canonical:` from `NODE_URL` as `<NODE_URL>/.well-known/security.txt`. A trailing slash on `NODE_URL` does not produce a double slash.

## Relationships
- Imports `buildSecurityTxt` from `@app/security-txt` (`src/app/security-txt.ts`), the only unit under test. It is called as `(settings, date)` and returns a string or `undefined`.

## Notes
- The tests never read the real clock or `process.env`. Settings are plain objects and time is injected.
- `undefined` is the signal for "do not serve". The tests don't show how the caller turns it into a response.
