---
source: src/app/security-txt.ts
generated_at: 2026-12-19T06:11:41.542857+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/security-txt.ts

## Purpose
Builds the body of the served `security.txt` document (RFC 9116, exposed under `/.well-known/`) as a pure function over parsed settings, so the route and the tests share one source. Publishing is opt-in: with no contact configured, a fork never publishes the boilerplate author's contact. The document is also withheld once its `Expires` date has passed, since RFC 9116 §2.5.5 says an expired file should not be trusted.

## Key elements
- `SecurityTxtSettings`: interface for the already-parsed variables the module reads. All four are optional strings: `NODE_SECURITY_CONTACT`, `NODE_SECURITY_EXPIRES` (ISO date), `NODE_SECURITY_POLICY_URL` and `NODE_URL`.
- `parseExpires(raw)`: private helper. It returns a `Date`, or `undefined` if the value is unset, blank or not a parseable date.
- `buildSecurityTxt(environment, now = new Date())`: returns the document text, or `undefined` when it should not be published. `now` is injectable so tests don't have to wait for a date.

## Behavior of `buildSecurityTxt`
- It returns `undefined` unless `NODE_SECURITY_CONTACT` is non-blank, `NODE_SECURITY_EXPIRES` parses, and the expiry is strictly after `now`. These are the two fields RFC 9116 requires.
- Otherwise it emits these lines, joined by `\n` with a trailing newline:
  - `Contact:`
  - `Expires:`, re-serialised with `toISOString()`, so a bare date also works
  - `Policy:`, only if `NODE_SECURITY_POLICY_URL` is set
  - `Preferred-Languages: en`, always present
  - `Canonical:`, only if `NODE_URL` is set. It is built with `new URL('/.well-known/security.txt', NODE_URL)`, so a trailing slash on `NODE_URL` doesn't matter.

## Relationships
- `src/app/config.ts`: supplies the parsed settings. The doc comment names `config.ts#securityTxtSettings` as the source of `SecurityTxtSettings`.
- `src/app/system-routes.ts`: serves the route. Per the module comments, an `undefined` result becomes a 404.
- `tests/unit/app/security-txt.test.ts`: unit tests for `buildSecurityTxt`. The injectable `now` exists for them.

## Notes
- Eligibility is checked on every call, not at boot, so a long-running server stops publishing the document once `Expires` passes.
- `Preferred-Languages` is hard-coded to `en`.
- Contact, policy and expiry values are trimmed (except `NODE_URL`, which is passed straight to `new URL`). An invalid `NODE_URL` would make `new URL` throw. Nothing in this file guards against that.
- See `docs/understand/security.md#reporting-a-vulnerability`.
