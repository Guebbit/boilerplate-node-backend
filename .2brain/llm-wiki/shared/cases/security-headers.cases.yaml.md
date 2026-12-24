---
source: shared/cases/security-headers.cases.yaml
source_sha256: c9206689c63f489ec233914e8d3f4443a6387c394c5d47af9a595c0be863b74e
context_sha256: 7e54c045121009c67b318245c450cc9d66a51ddc3caee83d106f14d05e964ac9
generated_at: 2026-12-24T23:24:55.538616+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/cases/security-headers.cases.yaml

## Purpose
A shared, data-driven test-case list of the security headers every HTTP response must carry, regardless of route. The headers come from `installSecurity` using helmet's defaults. The file says a "twin" implementation sets the same headers with the same values, so both are checked against this one file.

## Key elements
Top-level `cases:` list. Each entry has a `name` and a `header` (case-insensitive), plus one of:
- `value`: the exact value expected.
- `absent: true`: the header must not be on the response.

Headers covered:
- **Content-Security-Policy**: the full helmet 8 default string, with directives joined by `;` and no space. It includes `default-src 'self'`, `object-src 'none'`, `script-src 'self'`, `style-src 'self' https: 'unsafe-inline'` and `upgrade-insecure-requests`.
- **Cross-Origin-Opener-Policy** and **Cross-Origin-Resource-Policy**: both `same-origin`.
- **Origin-Agent-Cluster**: `?1`.
- **Referrer-Policy**: `no-referrer`.
- **Strict-Transport-Security**: `max-age=31536000; includeSubDomains`.
- **X-Content-Type-Options**: `nosniff`.
- **X-DNS-Prefetch-Control**: `off`.
- **X-Download-Options**: `noopen`.
- **X-Frame-Options**: `SAMEORIGIN`.
- **X-Permitted-Cross-Domain-Policies**: `none`.
- **X-XSS-Protection**: `0`.
- **X-Powered-By**: absent.
- **Vary**: `Origin`. The case name says this keeps a shared cache from mixing CORS variants.

## Relationships
- `shared/cases/ssrf.cases.yaml` is a sibling case file in the same `shared/cases/` directory. Nothing in this file references it directly.
- `shared/contracts/openapi.root.yaml` is the API contract. This file references it only through the graph. Nothing in the content links the two.

## Notes
- `'?1'`, `'off'` and `'0'` are quoted so YAML doesn't parse them as non-strings. `off` would otherwise become a boolean and `0` a number.
- The CSP is compared as an exact string. A helmet upgrade that changes a default fails this file, and the twin is then updated to the new value.
- The `Vary: Origin` case suggests CORS is applied to every response. The file doesn't show where.
