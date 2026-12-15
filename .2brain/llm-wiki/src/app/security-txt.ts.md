---
source: src/app/security-txt.ts
generated_at: 2026-12-14T10:27:31.248294+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/security-txt.ts

## Purpose
Builds the body of the security.txt file (RFC 9116), served at the well-known path `/.well-known/security.txt`, as a pure function over already-parsed settings, so the route and the tests share one source. Publishing is opt-in: a fork never publishes the boilerplate author's contact, and the file is withheld once its `Expires` date has passed (RFC 9116 §2.5.5).

## Key elements
- `SecurityTxtSettings` — interface of the variables read: `NODE_SECURITY_CONTACT`, `NODE_SECURITY_EXPIRES` (ISO date), `NODE_SECURITY_POLICY_URL`, and `NODE_URL` (the API's own origin, used for `Canonical`). All are optional.
- `parseExpires` (module-private) — returns a `Date` for `NODE_SECURITY_EXPIRES`, or `undefined` if it is unset, blank, or not parseable.
- `buildSecurityTxt(environment, now = new Date())` — returns the file text, or `undefined` when it should not be published.
  - It returns `undefined` unless `Contact` is non-empty (after trimming) and `Expires` parses and is strictly in the future relative to `now`.
  - Otherwise it emits these lines, newline-joined with a trailing newline: `Contact`, `Expires` (re-serialised via `toISOString()`), `Policy` (only if set), `Preferred-Languages: en`, and `Canonical` (only if `NODE_URL` is set).

## Relationships
- `src/app/config.ts` — the doc comment says the settings come from `securityTxtSettings` there, already parsed.
- `src/app/system-routes.ts` — the route that serves the result. The doc comments say it answers 404 when `undefined` is returned.
- `tests/unit/app/security-txt.test.ts` — the unit test. The `now` parameter exists so tests can control the clock without waiting for a date.

## Notes
- Expiry is checked on every call, not at boot, because the server may run for months.
- `Canonical` is built by resolving the well-known security.txt path against `NODE_URL` with `new URL`, which works whether or not `NODE_URL` has a trailing slash.
- A bare date such as `2027-01-01` in `NODE_SECURITY_EXPIRES` is accepted because it is re-serialised to a full ISO 8601 date-time.
- `Preferred-Languages` is hardcoded to `en`.
