---
source: src/infrastructure/http/frontend-link.ts
source_sha256: 2311c8728220e3c5cb5605afc45b92acf5d7656e1da4638ced57db90a1127ce1
context_sha256: a3bb22d4236ecdd991d64152edaa1b3f9fd6dd145157ce99c9faa27820b398e3
generated_at: 2026-12-14T10:40:53.936270+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/frontend-link.ts

## Purpose
Turns a path template plus parameters into a link into the paired frontend: its origin, the caller's locale, then the filled path. Infrastructure only builds URLs here. It does not know which links exist. Each module owns its own link kinds, `NODE_FRONTEND_LINK_*` env vars and default templates, and passes in an already-resolved template.

## Key elements
- `FRONTEND_LINK_RULES`: the default link templates and parameterless public pages, loaded at import from `frontend-links.generated` via `loadSharedRules` and validated with `frontendLinksSchema`. The paired frontend reads the same file.
- `linkTemplate`: re-export of the path-template Zod type from `shared-rules/frontend-links`. It is the type of a row in `ownLinkRows`'s `shape`.
- `ownLinkRows(section, shape)`: parses one section (`'links'` or `'staffPages'`) of `FRONTEND_LINK_RULES` against a caller-supplied Zod shape. A missing row fails at boot, and the error names the row.
- `fillPath(template, parameters)`: replaces every `{name}` with the URL-encoded value. A name the template lacks is never substituted. It is also used where a module stores a screen path (e.g. `notes/64b7...`) before any origin or locale is known.
- `frontendLink(template, locale, parameters)`: returns `${NODE_FRONTEND_URL}/${servedLocale}/${filledPath}`.
- `supportedLocale` (private): walks `localeCandidatesFor(locale)` and takes the first served tag, else `getFallbackLocale()`.

## Relationships
- `src/infrastructure/config/shared-rules/load.ts` and `src/infrastructure/config/shared-rules/frontend-links.ts`: supply `loadSharedRules`, `frontendLinksSchema` and `linkTemplate`, which build `FRONTEND_LINK_RULES`.
- `src/infrastructure/http/config.ts`: `siteConfig().NODE_FRONTEND_URL` provides the origin.
- `src/infrastructure/i18n/index.ts`: supplies `getFallbackLocale`, `isServedLocale` and `localeCandidatesFor`. `src/infrastructure/i18n/catalog.ts` and `src/infrastructure/i18n/served.ts` sit behind these in the i18n layer.
- `src/modules/account/config.ts`, `src/modules/users/config.ts` and `src/modules/notes/sitemap.ts`: neighbors in the graph. By this file's design, modules own their link kinds and defaults, and read their rows through `ownLinkRows`.
- `tests/unit/infrastructure/http/frontend-link.test.ts`: unit tests for this file.

## Notes
- The locale segment is never part of the template. It is always prepended from `locale`, since all frontend routes live under `/:locale`.
- Locale fallback matters because a frontend redirect from an unserved tag would drop the `#token` fragment of reset, signup and email-change links. The segment is therefore always a served tag (`it-CH` becomes `it`).
- `fillPath` uses a function replacer so `$&` and similar patterns in values are treated as literal text.
- `NODE_FRONTEND_URL` is read on each call, not at import, so tests can set it after import.
- `FRONTEND_LINK_RULES` is loaded at import time. A fork that drops a row's owner module gets a boot-time error from `ownLinkRows` rather than `undefined`.
