---
source: shared/cases/security-headers.cases.yaml
source_sha256: ffaee017d5fe5b53ab8d5d6c58b6ec38cda0bf061820de1e706e67158690ba61
context_sha256: 239ccb99bbbe781a1cbfb21e104f378a1a11d6a124062e5a27ceb3b8d3429fd4
generated_at: 2026-12-29T05:57:38.104458+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/cases/security-headers.cases.yaml

## Purpose
A shared, data-driven list of test cases describing the security headers every HTTP response must carry regardless of route. They reflect what `installSecurity` produces: helmet's defaults, with framing and `<base>` refused. A "twin" implementation sets the same headers with the same values, so this one file serves as the expected-behavior spec for both.

## Key elements
Each entry under `cases:` has a `name` and a `header` (matched case-insensitively). It also has either:
- `value`: the exact expected header value, or
- `absent: true`: the header must not appear on the response.

Expected headers:
- `Content-Security-Policy`: a restrictive policy. It sets `default-src 'self'`, `base-uri 'none'`, `frame-ancestors 'none'`, `object-src 'none'` and `script-src 'self'`. It also sets `upgrade-insecure-requests`, and allows `https:` fonts and styles, with `'unsafe-inline'` for styles.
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
- `X-Powered-By`: must be absent.
- `Vary`: `Origin`, so a shared cache cannot mix CORS variants.

## Relationships
- `scripts/audit/api-standards.yaml` is the only graph neighbor. This file doesn't reference it, and nothing in the content shows how the two interact.

## Notes
- The CSP is compared as helmet 8 writes it: directives joined with `;` and no space. A helmet upgrade that changes a default fails these cases, and the twin is then updated to the new value.
- `'?1'`, `'off'` and `'0'` are quoted so YAML doesn't read them as other types.
