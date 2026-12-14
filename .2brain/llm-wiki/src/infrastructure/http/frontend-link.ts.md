---
source: src/infrastructure/http/frontend-link.ts
source_sha256: 2311c8728220e3c5cb5605afc45b92acf5d7656e1da4638ced57db90a1127ce1
context_sha256: 27906e1fa43d2c8f133d7b0bbc27606a5c76e7f6fceb4458f6e6868001f670ab
generated_at: 2026-12-14T07:50:07.357371+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/frontend-link.ts

## Purpose
Turns a path template plus parameters into a link into the paired frontend: the frontend's origin, a served locale segment, and the filled-in path. Infrastructure only builds URLs here; it does not know which links exist. Each module that sends links owns its own link kinds, `NODE_FRONTEND_LINK_*` env vars and default templates, and passes in an already-resolved template.

## Key elements
- `FRONTEND_LINK_RULES`: the default link templates and parameterless public pages, loaded at import from `frontend-links.generated` via `loadSharedRules` and validated with `frontendLinksSchema`. The paired frontend reads the same file.
- `linkTemplate`: re-exported from `config/shared-rules/frontend-links`. It is the Zod type for one path template, used as a row type in `ownLinkRows`'s `shape`.
- `ownLinkRows(section, shape)`: parses the `links` or `staffPages` section of `FRONTEND_LINK_RULES` against a caller-supplied Zod shape. It throws at boot, naming the missing row, if a requested row is absent. The result is typed by `shape`.
- `fillPath(template, parameters)`: replaces every `{name}` placeholder with the URL-encoded value. Placeholders with no matching parameter are left as-is, and parameters the template doesn't use are ignored. It returns a locale-free path, which modules can also store when handing another module a screen to open.
- `frontendLink(template, locale, parameters)`: returns `${NODE_FRONTEND_URL}/${servedLocale}/${filledPath}`.
- `supportedLocale` (private): picks the first served tag from the locale's candidates (tag, then base language, e.g. `it-CH` gives `it`), otherwise the fallback locale.

## Relationships
- `src/infrastructure/config/shared-rules/frontend-links.ts` supplies `frontendLinksSchema` and `linkTemplate`. `src/infrastructure/config/shared-rules/load.ts` supplies `loadSharedRules`.
- `src/infrastructure/http/config.ts` supplies `siteConfig().NODE_FRONTEND_URL` for the origin.
- `src/infrastructure/i18n/index.ts` supplies `localeCandidatesFor`, `isServedLocale` and `getFallbackLocale`. The `catalog.ts` and `served.ts` modules in the same directory sit behind it.
- `src/modules/notes/sitemap.ts` is a neighbor in the graph, and the file itself names `notes/{id}` as an example template.
- `tests/unit/infrastructure/http/frontend-link.test.ts` covers this file.

## Notes
- The locale segment always comes from `locale` and never from the template, because every frontend route lives under `/:locale`.
- The locale is forced to a served tag because the frontend redirects stray tags, and that redirect drops the `#token` fragment of reset, signup and email-change links.
- `NODE_FRONTEND_URL` is read lazily on each call, so tests can set it after import.
- `fillPath` uses a function replacer, so `$&` and similar sequences in values are inserted literally.
- `FRONTEND_LINK_RULES` is loaded at module import, so a bad or missing rules file fails at startup.
