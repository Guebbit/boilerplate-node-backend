---
source: src/infrastructure/http/frontend-link.ts
source_sha256: 2311c8728220e3c5cb5605afc45b92acf5d7656e1da4638ced57db90a1127ce1
context_sha256: b35f3020b47b63b3ba68c4f6ac6e4bfa39f14c6fcf17db61094534e1a0b539cb
generated_at: 2026-12-29T06:05:52.640388+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/frontend-link.ts

## Purpose
Turns a path template plus parameters into a link into the paired frontend, using the frontend's origin and the caller's locale. It sits in infrastructure and builds URLs only. It doesn't know which links exist. Each module that sends a link owns its own link kinds, `NODE_FRONTEND_LINK_*` env vars and default templates, and passes in a template that is already resolved.

## Key elements
- `FRONTEND_LINK_RULES`: the default link templates and the public pages that take no id. They are loaded from `shared/rules/frontend-links.generated.yaml` through `loadSharedRules` and validated with `frontendLinksSchema`. The paired frontend reads the same file.
- `linkTemplate`: a re-export from the shared-rules schema. It is the Zod type for one path template, used as a row type in `ownLinkRows`'s `shape`.
- `ownLinkRows(section, shape)`: parses `FRONTEND_LINK_RULES[section]` (`'links'` or `'staffPages'`) against a Zod object built from `shape`. It returns the typed rows the caller named. If a named row is missing, the module fails at boot and the error names the row.
- `supportedLocale` (private): walks `localeCandidatesFor(locale)` and takes the first candidate that `isServedLocale` accepts. If none is served, it returns `getFallbackLocale()`. For example, `it-CH` resolves to `it`.
- `fillPath(template, parameters)`: replaces each `{name}` placeholder with the URL-encoded value. It returns only the part of the link after the locale, for example `notes/{id}` becomes `notes/<id>`. Modules can also use it to store a screen reference before any origin or locale is known.
- `frontendLink(template, locale, parameters)`: returns `${NODE_FRONTEND_URL}/${supportedLocale(locale)}/${fillPath(...)}`.

## Relationships
- `config/shared-rules/frontend-links.ts` provides `frontendLinksSchema` and `linkTemplate`. `config/shared-rules/load.ts` provides `loadSharedRules`.
- `http/config.ts` provides `siteConfig()`, which supplies `NODE_FRONTEND_URL`.
- `i18n/index.ts` provides `getFallbackLocale`, `isServedLocale` and `localeCandidatesFor`. `i18n/catalog.ts` and `i18n/served.ts` are neighbors in the same i18n area.
- The modules `account/config.ts`, `personal-tokens/config.ts` and `users/config.ts` are neighbors that take part in the link flow. Based on the doc comments, they own their link kinds and defaults and pass resolved templates in. `notes/sitemap.ts` is also a neighbor.
- `tests/unit/infrastructure/http/frontend-link.test.ts` covers this file.

## Notes
- The locale segment is never part of `template`. `frontendLink` always puts it first, because every route on the frontend lives under `/:locale`.
- The locale is forced to a served tag. A redirect from an unserved tag would drop the `#token` fragment of reset, signup and email-change links.
- `fillPath` uses a function replacer, so a `$&` in a value is treated as text and not as a replacement pattern. A parameter name the template lacks is never substituted.
- `siteConfig()` is read on each call, not at import. A test can therefore set `NODE_FRONTEND_URL` after import. The code comments say it falls back to the frontend's local dev port, as `oauthFrontendCallbackBase` does.
