---
source: src/app/secure-headers.ts
source_sha256: a3458254f716c1e4af87c3c213f4a8d192a70f838c77441461ca51d29ea1e641
context_sha256: b59220272e7ca04b5ba160b7cc30d01e00053bb4501e7ee30a260b739c3d23a8
generated_at: 2026-12-29T05:13:05.897880+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/secure-headers.ts

## Purpose
Defines the HTTP security headers shared by both processes: the web app and the worker's listener. It uses helmet's defaults but refuses framing and `<base>`, since neither process serves a page and nothing they answer should be framed (ASVS 5.0 3.4.3, 3.4.6).

## Key elements
- `secureHeaders` — the single export, a helmet middleware built with:
  - `contentSecurityPolicy.directives.baseUri: ["'none'"]` — blocks `<base>`.
  - `contentSecurityPolicy.directives.frameAncestors: ["'none'"]` — blocks framing.
  - `xFrameOptions: { action: 'deny' }` — the same framing ban for browsers that ignore `frame-ancestors`.

## Relationships
The provided content has no imports from `src/app/security.ts` or `src/app/worker-process.ts`, and it doesn't reference them. Its only import is `helmet`. The module doc says both the web app and the worker's listener use these headers. Both neighbors are plausible consumers, but this file doesn't show that.

## Notes
- helmet replaces a default directive when you name it, so `baseUri` and `frameAncestors` override helmet's values. The other CSP directives keep helmet's defaults.
- helmet also drops the `X-Powered-By` header.
- Further background is in `docs/understand/defences/infrastructure.md#headers-the-browser-acts-on`.
