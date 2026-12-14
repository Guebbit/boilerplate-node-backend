---
source: src/app/security-txt.ts
source_sha256: c313a3162d037ebfc4c23fb8ba512a118210134dcfa1b421919c9e3489a451fb
context_sha256: c05f75ebb8f06eff5198399f4240a8cd9e98194ba12f62ad72e75209265968bc
generated_at: 2026-12-14T07:37:08.450564+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/security-txt.ts

## Purpose
Builds the body of the `/.well-known/security.txt` file (RFC 9116) as a pure function over already-parsed settings, so the route and the tests share a single source. Publishing is opt-in: a fork never exposes the boilerplate author's contact, and the file is withheld again once its `Expires` date has passed.

## Key elements
- **`SecurityTxtSettings`** – interface for the variables read: `NODE_SECURITY_CONTACT`, `NODE_SECURITY_EXPIRES` (ISO date), `NODE_SECURITY_POLICY_URL`, and `NODE_URL` (used for the `Canonical` line). All are optional.
- **`buildSecurityTxt(environment, now = new Date())`** – returns the file text, or `undefined` when it should not be published. Requires a non-blank contact and a parseable `Expires` strictly after `now`. Output lines, in order: `Contact`, `Expires` (re-serialised with `toISOString()`), `Policy` (if set), `Preferred-Languages: en`, and `Canonical` (if `NODE_URL` is set). Lines are joined with `\n` and end with a trailing newline.
- **`parseExpires`** (private) – returns a `Date`, or `undefined` if the value is unset, blank, or not a valid date.

## Relationships
- **`src/app/config.ts`**: the settings type refers to `securityTxtSettings` in this file as the source of the parsed variables.
- **`src/app/system-routes.ts`**: the route that serves the file. Per the doc comments, it answers 404 when `buildSecurityTxt` returns `undefined`.
- **`tests/unit/app/security-txt.test.ts`**: tests the function. The injectable `now` parameter lets tests control the clock instead of waiting for a date to pass.

## Notes
- The opt-in and expiry checks run on every call, not at boot, because a server can run for months.
- `Canonical` is built with `new URL('/.well-known/security.txt', NODE_URL)`, so `NODE_URL` works with or without a trailing slash.
- Because `Expires` is re-serialised, a bare date such as `2027-01-01` is accepted and emitted as a full ISO 8601 date-time.
- An `Expires` exactly equal to `now` counts as expired.
- Contact and policy values are trimmed. They are otherwise emitted as given, with no validation.
- The module's doc comment points to `docs/understand/security.md#reporting-a-vulnerability`.
