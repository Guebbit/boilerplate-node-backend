---
source: src/app/security-txt.ts
source_sha256: c313a3162d037ebfc4c23fb8ba512a118210134dcfa1b421919c9e3489a451fb
context_sha256: c05f75ebb8f06eff5198399f4240a8cd9e98194ba12f62ad72e75209265968bc
generated_at: 2026-12-24T23:40:29.679438+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/security-txt.ts

## Purpose
Builds the body of the security.txt document (RFC 9116), served at the `/.well-known/security.txt` URL path, as a pure function over already-parsed settings. The route and the tests share this one source. Publishing is opt-in, so a fork never exposes the boilerplate author's contact. The output also switches off once its `Expires` date passes.

## Key elements
- **`SecurityTxtSettings`** (interface): the optional inputs, all `string | undefined`.
  - `NODE_SECURITY_CONTACT`: where a researcher reports to.
  - `NODE_SECURITY_EXPIRES`: an ISO date.
  - `NODE_SECURITY_POLICY_URL`: a link to the disclosure policy.
  - `NODE_URL`: the API's own origin, used for the `Canonical` line.
- **`buildSecurityTxt(environment, now = new Date())`**: returns the text, or `undefined` when nothing should be published.
  - It returns `undefined` if the contact is missing or blank, if `Expires` is unset or unparseable, or if `Expires` is at or before `now`.
  - Otherwise it emits these lines, joined by `\n` with a trailing newline:
    - `Contact`
    - `Expires` (re-serialised with `toISOString()`)
    - `Policy` (only if set)
    - `Preferred-Languages: en` (always)
    - `Canonical` (only if `NODE_URL` is set)
- **`parseExpires`** (private): returns a `Date`, or `undefined` for blank or invalid input.

## Relationships
- **`src/app/config.ts`**: provides the parsed settings, per the doc comment (`config.ts#securityTxtSettings`). This file does not import it.
- **`src/app/system-routes.ts`**: the route that serves this body. `undefined` means the route answers 404.
- **`tests/unit/app/security-txt.test.ts`**: exercises `buildSecurityTxt`, using the injectable `now` to avoid waiting on dates.

## Notes
- `Contact` and `Expires` are the only fields RFC 9116 requires, so both must be usable for anything to be published.
- Expiry is checked on every call, not at boot, because a server can run for months.
- `new URL('/.well-known/security.txt', NODE_URL)` handles a `NODE_URL` with or without a trailing slash.
- A bare date such as `2027-01-01` is accepted and normalised to a full ISO 8601 date-time.
- The contact and policy values are trimmed, but the `NODE_URL` value is not.
