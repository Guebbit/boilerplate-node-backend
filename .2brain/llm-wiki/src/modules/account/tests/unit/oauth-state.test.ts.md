---
source: src/modules/account/tests/unit/oauth-state.test.ts
source_sha256: 7a4be4a4211b04b2011588d0037b697ddc5bceafd79eecae43eb2a9563ae1ab3
context_sha256: 1ade783eda3380f5905fe638421ba9b14f15af91dcfbe01f9abc221497549d50
generated_at: 2026-12-14T11:40:45.875591+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/unit/oauth-state.test.ts

## Purpose
Unit tests for the pure helpers in `src/modules/account/oauth/state.ts`: the OAuth CSRF `state` token, the PKCE verifier/challenge pair, and the guards for the `continue` path and locale tag. Cookie handling is deliberately not covered here. The file's header says the integration and contract suites exercise it end to end.

## Key elements
- **`generateOAuthState`**: expects 32 lowercase hex characters (128 bits), and a different value on each call.
- **`stateMatches`**: expects `true` only for an identical, non-empty pair. It returns `false` for a mismatch, for a missing side, for two empty strings, and when one side is an array (a repeated query param in Express).
- **`generateCodeVerifier`**: expects 43 base64url characters (256 bits), and a different value on each call.
- **`codeChallengeOf`**: expects a deterministic 43-character base64url output, and different outputs for different verifiers. It is also checked against the RFC 7636 Appendix B worked example.
- **`isSameOriginPath`**: accepts a path with a single leading slash, and keeps the query and hash (`/en/notes?page=2#top`, `/products#top`). It rejects the following:
  - protocol-relative `//host` addresses
  - absolute URLs
  - paths with no leading slash
  - backslash and tab/newline tricks (`/\evil`, `/\t/evil`, `/\n/evil`)
  - dot-segment paths that resolve elsewhere (`/..//evil`, `/%2e%2e//evil`, `/a/../..//evil`, `/a/../b`)
  - non-strings, including arrays and numbers
- **`isLocaleTag`**: accepts tags such as `it`, `en`, `pt-BR`, `zh-Hant-TW` and `fil`. It rejects empty or one-letter strings, URLs, paths, markup, CRLF injection, underscore forms, tags with too many subtags, arrays and `undefined`.

## Relationships
- Imports all six exports from `src/modules/account/oauth/state.ts` (`../../oauth/state`) and tests them directly, with no mocks.

## Notes
- The `isSameOriginPath` cases are mostly open-redirect hardening. Several rejected inputs would be read by a browser as another origin or path (backslashes, tabs, encoded or literal dot segments).
- `isSameOriginPath` and `isLocaleTag` also reject array input, the same repeated-query-param trap that `stateMatches` guards.
- The `it.each` titles for `isSameOriginPath` use `%j`, so the control characters in the inputs show up escaped in test output.
