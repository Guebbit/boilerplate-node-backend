---
source: src/infrastructure/i18n/config.ts
source_sha256: 69962a9c214275144ce5ab6b4c0bce5873dede5863ceeca6793aabb318ecf4a1
context_sha256: 8ef10f64383435ea15b78bf3c3f3a16ebf41ec77829b49808c1ad1873232483c
generated_at: 2026-12-14T07:55:29.329286+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/i18n/config.ts

## Purpose
Declares the locale configuration for a deployment: the default locale, the fallback locale, the set of supported languages, and how often the edited-copy overlay is refreshed. Values come from environment variables through the shared config system.

## Key elements
- `localeConfig`: the exported config object, created with `defineConfig` under the name `'locales'`. Its shape has these fields:
  - `NODE_DEFAULT_LOCALE`: a `locale` field, default `'en'`.
  - `NODE_FALLBACK_LOCALE`: a `locale` field, default `'en'`.
  - `NODE_SUPPORTED_LOCALES`: a `locales()` field with no default declared here.
  - `NODE_LOCALE_OVERRIDE_REFRESH_MS`: an `int` field, default `MINUTE_MS` (one minute), with a minimum of 1.

## Relationships
- `src/infrastructure/config/define.ts`: supplies `defineConfig`, which builds `localeConfig`.
- `src/infrastructure/config/fields.ts`: supplies the field builders `int`, `locale` and `locales`.
- `src/domain-primitives/time.ts`: supplies `MINUTE_MS`, the default refresh interval.
- `src/app/config.ts`, `src/infrastructure/i18n/catalog.ts` and `src/infrastructure/i18n/overrides.ts` are graph neighbors. This file does not import them, and its content shows no direct interaction. The module doc and the refresh setting name suggest the overrides module uses the refresh interval, but that is not visible here.

## Notes
- The module doc points to `docs/operate/configuration.md#who-owns-what` for ownership of config.
- `NODE_SUPPORTED_LOCALES` is the only field here with no default.
