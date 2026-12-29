---
source: src/app/static-assets.ts
source_sha256: 9069a03764f4b853b464e3252b6926cf5261eba3e093a3e47d2d80caa52449cd
context_sha256: 8e0de5bde2ed12da05a91e330e6bf0f125927b597de9dde404889a934cb71fdf
generated_at: 2026-12-29T05:13:27.201634+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/static-assets.ts

## Purpose
Installs the Express handler that serves uploaded images and other public assets from the configured public directory. The app serves them itself rather than through a reverse proxy, so the test suite can verify the security and caching guarantees.

## Key elements
- `installStatic(app: Express): void` is the only export. It reads `imageConfig().NODE_PUBLIC_PATH` and mounts `express.static` on the app with these options:
  - `dotfiles: 'ignore'`, so dotfiles return 404.
  - `index: false`, so there are no directory listings.
  - `redirect: false`, so a directory requested without its trailing slash gets the API's 404 instead of Express's HTML redirect page.
  - `maxAge: '1y'` with `immutable: true` as the default cache policy.
  - A `setHeaders` hook that runs for every file served (see below).
- `setHeaders` does three things:
  - It sets `Cross-Origin-Resource-Policy: cross-origin`, which overrides helmet's `same-origin` default so a frontend on another port can load the images.
  - It adds a UTF-8 charset to `.svg` (`image/svg+xml`) and `.xml` (`application/xml`) responses, using the extension match case-insensitively.
  - For any file whose top-level directory under the root is not `images`, it replaces `Cache-Control` with `FIXED_NAME_CACHE_CONTROL`.
- `FIXED_NAME_CACHE_CONTROL` is `'public, max-age=86400'`, one day. It applies to assets whose names stay the same across edits, such as the favicon and web manifest.
- `TYPES_WITH_CHARSET` is the extension-to-Content-Type table behind the charset behaviour (ASVS 5.0 4.1.1, RFC 7303 §3.1).

## Relationships
- `src/infrastructure/adapters/config.ts` supplies `imageConfig()`, whose `NODE_PUBLIC_PATH` is the static root.
- `src/app.ts` is the application setup that would call `installStatic` with the Express app.
- `package.json` is a graph neighbor. This file imports `express` (and its `Express` type) from it, along with Node's built-in `path`.

## Notes
- Safety against serving HTML from an upload path depends on upstream code, not on this file. Stored extensions come from a closed set (`resolveUploadFilename`) and the bytes are verified to match, so the extension-derived `Content-Type` can't be `text/html`.
- Only files under `images/` get the one-year `immutable` policy. The comment says those names are random or content-hashed. Other files get one day instead, and because `Cache-Control` is set in `setHeaders`, `express.static` leaves it alone.
- If a fork serves SVG or XML in an encoding other than UTF-8, it must change `TYPES_WITH_CHARSET`.
