---
source: shared/cases/security-headers.cases.yaml
source_sha256: c9206689c63f489ec233914e8d3f4443a6387c394c5d47af9a595c0be863b74e
context_sha256: 674f34322e36ce0e6d6f72f4b72367bad2ea8d364f5b4ad9a6345625a9b5850b
generated_at: 2026-12-14T07:29:39.767334+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/cases/security-headers.cases.yaml

## Purpose
A declarative list of test cases describing the security headers every HTTP response must carry, regardless of route. The headers come from `installSecurity` using helmet's defaults. The same file drives a "twin" implementation, which must set the same headers with the same values.

## Key elements
- `cases:` is the top-level list. Each entry has a `name` and a `header`, plus either `value` or `absent`.
- `header` is the header name, compared case-insensitively.
- `value` is the exact expected value.
- `absent: true` means the header must NOT be on the response.
- Headers expected with a value:
  - `Content-Security-Policy`: `default-src 'self'`, `object-src 'none'`, `script-src 'self'`, `upgrade-insecure-requests` and others.
  - `Cross-Origin-Opener-Policy`: `same-origin`.
  - `Cross-Origin-Resource-Policy`: `same-origin`.
  - `Origin-Agent-Cluster`: `?1`.
  - `Referrer-Policy`: `no-referrer`.
  - `Strict-Transport-Security`: `max-age=31536000; includeSubDomains`.
  - `X-Content-Type-Options`: `nosniff`.
  - `X-DNS-Prefetch-Control`: `off`.
  - `X-Download-Options`: `noopen`.
  - `X-Frame-Options`: `SAMEORIGIN`.
  - `X-Permitted-Cross-Domain-Policies`: `none`.
  - `X-XSS-Protection`: `0`.
  - `Vary`: `Origin`, so shared caches cannot mix CORS variants.
- `X-Powered-By` is the only header expected to be absent, so the framework is not announced.

## Relationships
`shared/cases/ssrf.cases.yaml` is a sibling case file in the same `shared/cases/` directory. Nothing in this file's content references it directly. The comment mentions only the twin implementation and `installSecurity`.

## Notes
- The CSP is compared as a literal string as helmet 8 writes it: directives joined with `;` and no space. A helmet upgrade that changes a default makes this case fail, and the twin then follows the new value.
- Values that YAML would otherwise parse as non-strings are quoted: `'?1'`, `'off'` and `'0'`.
- The `Vary: Origin` case implies CORS handling is installed alongside the security headers. The file itself does not show where.
