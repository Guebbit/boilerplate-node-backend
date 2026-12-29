---
source: src/app/secure-headers.ts
source_sha256: a3458254f716c1e4af87c3c213f4a8d192a70f838c77441461ca51d29ea1e641
context_sha256: b59220272e7ca04b5ba160b7cc30d01e00053bb4501e7ee30a260b739c3d23a8
generated_at: 2026-12-29T06:00:10.770231+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/secure-headers.ts

## Purpose
Defines the HTTP security headers shared by both processes: the web app and the worker's listener. It uses helmet's defaults and additionally refuses framing and `<base>`. Neither process serves a page, so nothing they answer should be framed (ASVS 5.0 3.4.3, 3.4.6).

## Key elements
- `secureHeaders` (the only export): a helmet middleware instance. It sets the security headers and drops `X-Powered-By`.
  - Content-Security-Policy overrides two directives: `baseUri: 'none'` and `frameAncestors: 'none'`. The other default directives remain.
  - `X-Frame-Options` is set to `deny`, for browsers that ignore `frame-ancestors`.

## Relationships
The neighbors are `src/app/security.ts` and `src/app/worker-process.ts`. The file imports nothing from either one. The module doc says the headers serve both the web app and the worker's listener, so `worker-process.ts` is presumably one consumer. The file does not show how either neighbor uses `secureHeaders`.

## Notes
- In helmet, a directive named in the options replaces its default. Directives not named keep their defaults.
- More background is in `docs/understand/defences/infrastructure.md#headers-the-browser-acts-on`.
