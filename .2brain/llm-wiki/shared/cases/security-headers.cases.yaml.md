---
source: shared/cases/security-headers.cases.yaml
source_sha256: ffaee017d5fe5b53ab8d5d6c58b6ec38cda0bf061820de1e706e67158690ba61
context_sha256: a29b2c5d7652efbce05189ed5e6b44ed3d4766016e5935e4d66f05045ba90e12
generated_at: 2026-12-29T05:10:48.862760+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/cases/security-headers.cases.yaml

## Purpose
A shared, declarative list of test cases that pins down the security headers every response must carry, regardless of route. They come from `installSecurity`, which uses helmet's defaults but refuses framing and `<base>`. The comments say a "twin" implementation sets the same headers with the same values, so this one file drives both.

## Key elements
- `cases:` is the top-level list. Each entry has a `name` (a human-readable assertion) and a `header`, plus either `value` or `absent`.
- `header` is the header name, matched case-insensitively.
- `value` is the exact expected header value.
- `absent: true` means the header must NOT be on the response. Only `X-Powered-By` uses it.
- Headers with an exact value:
  - `Content-Security-Policy`: a full policy. It includes `default-src 'self'`, `base-uri 'none'`, `frame-ancestors 'none'`, `object-src 'none'`, `script-src 'self'` and `upgrade-insecure-requests`.
  - `Cross-Origin-Opener-Policy`: `same-origin`.
  - `Cross-Origin-Resource-Policy`: `same-origin`.
  - `Origin-Agent-Cluster`: `?1`.
  - `Referrer-Policy`: `no-referrer`.
  - `Strict-Transport-Security`: `max-age=31536000; includeSubDomains`.
  - `X-Content-Type-Options`: `nosniff`.
  - `X-DNS-Prefetch-Control`: `off`.
  - `X-Download-Options`: `noopen`.
  - `X-Frame-Options`: `DENY`.
  - `X-Permitted-Cross-Domain-Policies`: `none`.
  - `X-XSS-Protection`: `0`.
  - `Vary`: `Origin`. This keeps a shared cache from mixing CORS variants.

## Relationships
- `shared/cases/ssrf.cases.yaml` lives in the same `shared/cases/` directory. It is presumably another case file in the same style, but nothing in this file's content references it.
- `CLAUDE.md` is a graph neighbor. This file's content does not reference it.

## Notes
- The CSP is compared as helmet 8 writes it: directives joined with `;` and no space after it. A helmet upgrade that changes a default will fail this case, and the twin is then updated to the new value.
- Values like `'?1'`, `'off'` and `'0'` are quoted so YAML reads them as strings, not booleans or numbers.
- The expected values are exact, not substring matches.
