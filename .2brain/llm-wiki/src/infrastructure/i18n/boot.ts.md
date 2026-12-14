---
source: src/infrastructure/i18n/boot.ts
source_sha256: e7696e70dfbd049342375a2097b044c040574c4a270a2cafddfbaadbc433e0a5
context_sha256: 72ae121085646f6116e7156807b675c57db15e692c10bee64dda15ef4e1fe35b
generated_at: 2026-12-14T07:55:07.633040+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/i18n/boot.ts

## Purpose
Brings up the single global i18next instance shared by every entry point: the real app boot (`app.ts`), the ops script `scripts/ops/run-job.ts` (rendering email copy outside the HTTP process), and jest's global setup (bound to `en`). Each caller works out where its locale directories live; this file only takes the resolved list and initializes i18next.

## Key elements
- `bootI18n(localeDirectories, lng = getDefaultLocale())` — the only export. It does two things:
  - Registers the directories through `registerLocaleDirectories`.
  - Calls `i18next.init` and returns the resulting `Promise<TFunction>`.
- The init options are:
  - `lng` — the active language.
  - `fallbackLng` — from `getFallbackLocale()`.
  - `supportedLngs` — from `listSupportedLocales()`.
  - `resources` — from `loadLocaleResources()`, so dictionaries are in-memory with no backend.
  - `interpolation.escapeValue: false`.

## Relationships
- **`./catalog`** — supplies everything `bootI18n` needs: `registerLocaleDirectories`, `getDefaultLocale`, `getFallbackLocale`, `listSupportedLocales` and `loadLocaleResources`. It owns locale knowledge; this file just wires it into i18next.
- **`src/app/boot-rendering.ts`**, **`src/infrastructure/i18n/index.ts`** and **`tests/support/setup.ts`** are graph neighbors. Only `tests/support/setup.ts` is described in the file itself (jest's global setup, which passes `en` explicitly). The file shows no direct interaction with the other two.

## Notes
- Run `bootI18n` before anything calls `t()`. `registerValidationMessages()` is called out specifically because it installs Zod's error map through `t()`.
- `lng` defaults to the catalog's default locale. This suits production boot and the ops script. Tests pin a language by passing it explicitly.
- `escapeValue: false` is deliberate. Values are escaped once, at the sink (the HTML template), so names are not double-escaped and plain-text subjects stay plain.
- Locale directories must be absolute paths, each holding `<locale>.json` files.
- Further background is in `docs/understand/i18n.md#what-is-in-the-module`.
