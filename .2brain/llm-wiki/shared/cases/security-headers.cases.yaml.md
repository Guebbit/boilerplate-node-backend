---
source: shared/cases/security-headers.cases.yaml
source_sha256: c9206689c63f489ec233914e8d3f4443a6387c394c5d47af9a595c0be863b74e
context_sha256: 674f34322e36ce0e6d6f72f4b72367bad2ea8d364f5b4ad9a6345625a9b5850b
generated_at: 2026-12-14T10:19:21.955080+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/cases/security-headers.cases.yaml

## Purpose
A shared, declarative list of test cases describing the security headers that every response must carry regardless of route. The headers come from `installSecurity` with helmet's defaults. A "twin" implementation sets the same headers with the same values, so both are checked against this one file.

## Key elements
- `cases:` is a list of entries. Each has a `name` and a `header`, plus either `value` or `absent`.
- `header` is the header name, matched case-insensitively.
- `value` is the exact value expected.
- `absent: true` means the header must not be on the response.
- The expected headers are:
  - `Content-Security-Policy`: `default-src 'self'`, `object-src 'none'`, `script-src 'self'`, `frame-ancestors 'self'`, `upgrade-insecure-requests`, and so on.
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
- `X-Powered-By` is the only `absent: true` case, so the framework is not announced.

## Relationships
`shared/cases/ssrf.cases.yaml` sits in the same `shared/cases/` directory and is the only listed neighbor. Both are shared case-data files. Nothing in this file references it directly.

## Notes
- The CSP is compared as helmet 8 writes it: directives joined by `;` with no space. A helmet upgrade that changes a default fails these cases, and the twin is then updated to the new value.
- `X-DNS-Prefetch-Control` (`'off'`), `X-XSS-Protection` (`'0'`) and `Origin-Agent-Cluster` (`'?1'`) are quoted in the YAML so they stay strings.
- `Strict-Transport-Security` is written without quotes. The value contains `; ` but is still a plain string.
