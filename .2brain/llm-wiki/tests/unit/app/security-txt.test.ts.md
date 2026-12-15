---
source: tests/unit/app/security-txt.test.ts
generated_at: 2026-12-14T13:35:40.999965+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/app/security-txt.test.ts

## Purpose
Unit tests for `buildSecurityTxt`, the pure function that renders the body of a `security.txt` document (served at `/.well-known/security.txt`) from environment-style settings and a supplied clock. It checks the RFC 9116 behavior: the document is published only when a contact and a valid, unexpired `Expires` value exist.

## Key elements
- `NOW`: fixed `Date` (`2026-09-29T00:00:00Z`) passed to every call, so expiry checks are deterministic.
- Test cases for `buildSecurityTxt(settings, date)`, where the second argument is the instant the file is rendered at:
  - Returns `undefined` when `NODE_SECURITY_CONTACT` is not set.
  - Returns `undefined` when `NODE_SECURITY_EXPIRES` is missing or unparseable (e.g. `'soon'`), since RFC 9116 requires `Expires`.
  - With only contact and expiry, outputs `Contact`, `Expires` (normalized to ISO, e.g. `2027-01-01` becomes `2027-01-01T00:00:00.000Z`) and `Preferred-Languages: en`, each on its own line and ending with a newline. Unset optional fields are omitted.
  - Returns `undefined` once `Expires` is in the past. Expiring at exactly the supplied instant also counts as expired.
  - Judges expiry against the date passed on each call. The same settings give a body at `2026-09-30T23:59:59Z` and `undefined` at `2026-10-01T00:00:01Z`.
  - Adds `Policy:` from `NODE_SECURITY_POLICY_URL`. Adds `Canonical:` as `<NODE_URL>/.well-known/security.txt`, with the trailing slash on `NODE_URL` not doubled.

## Relationships
- Imports `buildSecurityTxt` from `@app/security-txt` (`src/app/security-txt.ts`), the only module under test. The tests call it directly with plain settings objects and no mocks.

## Notes
- The tests show that "published" and "not published" are signalled by a string versus `undefined` return value. Mapping `undefined` to a response, such as a 404, is outside this file.
- The tests also show that the expiry check runs at call time, not at startup, so a long-running server stops publishing once `Expires` passes.
