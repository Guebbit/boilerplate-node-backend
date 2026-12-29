---
source: src/app/static-assets.ts
source_sha256: 9069a03764f4b853b464e3252b6926cf5261eba3e093a3e47d2d80caa52449cd
context_sha256: 8e0de5bde2ed12da05a91e330e6bf0f125927b597de9dde404889a934cb71fdf
generated_at: 2026-12-29T06:00:31.129821+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/static-assets.ts

## Purpose
Installs the Express handler that serves uploaded images and other public assets from the configured public directory. The app serves them itself, not through a reverse proxy, so the security and caching behavior stays under test. It applies hardened `express.static` options plus per-file response headers.

## Key elements
- `installStatic(app)` is the only export. It mounts `express.static` on the given Express app, rooted at `imageConfig().NODE_PUBLIC_PATH`.
- `FIXED_NAME_CACHE_CONTROL` is `'public, max-age=86400'`. It is the one-day cache policy for assets whose names don't change, such as the favicon and web manifest.
- `TYPES_WITH_CHARSET` maps `.svg` and `.xml` to Content-Type values with `charset=utf-8`. Express sends these types without a charset by default.
- Static options: `dotfiles: 'ignore'`, `index: false`, `redirect: false`, `maxAge: '1y'`, `immutable: true`.
- The `setHeaders` callback runs for each file and does three things:
  - It sets `Cross-Origin-Resource-Policy: cross-origin`.
  - It overrides `Content-Type` for SVG and XML files, matching the extension case-insensitively.
  - It replaces `Cache-Control` with the one-day value for any file whose top-level directory under the root is not `images`.

## Relationships
- `src/infrastructure/adapters/config.ts`: supplies `imageConfig()`, whose `NODE_PUBLIC_PATH` is the static root.
- `src/app.ts`: presumably the caller that passes in the Express app. This page doesn't show the call site.
- `package.json`: not directly visible in the file content. The file imports `express` and uses Node's `node:path`.

## Notes
- Safety depends on upstream checks. Stored upload extensions come from a closed set (`resolveUploadFilename`) and the file bytes are verified to match. Because `express.static` derives `Content-Type` from the extension, an upload path can't answer `text/html`.
- `redirect: false` makes a directory requested without a trailing slash fall through to the API's 404. Express's own redirect page lacks `frame-ancestors` in its CSP.
- The CORP override exists because helmet defaults to `same-origin`, which would block the paired frontend from loading images from another port.
- The `images/` directory gets the one-year `immutable` policy because its filenames are random or content-hashed. Everything else gets one day. The one-day header is set in `setHeaders`, and `express.static` leaves an existing `Cache-Control` alone.
- A fork that serves SVG or XML in a non-UTF-8 encoding must change `TYPES_WITH_CHARSET`.
- The comments cite ASVS 5.0 4.1.1 and RFC 7303 §3.1 for the charset behavior.
