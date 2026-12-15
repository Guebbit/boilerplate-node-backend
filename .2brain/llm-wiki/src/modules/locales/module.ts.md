---
source: src/modules/locales/module.ts
source_sha256: a666556d0f44b481dcf1924be3c64e941f88b3c6eb99eaff95f3767595196995
context_sha256: 47d1246b0085186581b00c30512a2db1e5f585fb3200fa3d659e631b6fb4bf76
generated_at: 2026-12-14T11:53:20.803805+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/locales/module.ts

## Purpose
Module manifest for the `locales` module. It declares the module's routes, config slice, own message files and personal-data handling. Its `onRegistered` hook also installs the two kernel ports this module owns. Per the header comment, deployed dictionary files and runtime override rows are two tiers that never merge, and neither is awaited on the request path. A database outage therefore only leaves the overlay stale.

## Key elements
- **`onRegistered(modules)`** runs once every enabled module is known. It does four things:
  - Calls `registerLocaleOverrideProvider(() => localeService.readLocaleOverlay())` so `@infrastructure/i18n` picks up runtime overrides and language on/off state.
  - Calls `registerTranslationPort({...})` with these entries:
    - `resolve`, `removeAll`, `search`, `plan`, `write` and `readAll`.
    - `readServed`.
    - `canPreviewDrafts`, which returns `!hasAnonymousReadScope(localeService.callerScope, caller)`.
  - Calls `localeService.setTranslatables(resolveTranslatables(modules))`.
  - Calls `setLanguageNeutralReads(resolveLanguageNeutralReads(modules))`.
- **Default export** is the `AppModule` manifest (`satisfies AppModule`):
  - `name: 'locales'`.
  - `mounts`: `router` at `/locales`.
  - `languageNeutralReads`: `/locales`, `/locales/apps`, `/locales/{locale}`, `/locales/{locale}/messages` and `/locales/{locale}/dictionary`.
  - `config: [localesConfig.slice]`.
  - `onRegistered`.
  - `locales`: the `locales` directory next to the file. It holds the module's own error-message copy.
  - `personalData`: one `translationAttribution` section.

## Relationships
- `./routes` supplies the `router` that is mounted.
- `./services` supplies `localeService`, which provides the overlay, the translatables setter and `callerScope`.
- `./services/translations` supplies `planForPort` and `writeForPort`.
- `./repository` supplies `translationRepository`. It backs the port methods (`resolveEntityFields`, `removeEntityTranslations`, `findEntityIdsByFieldMatch`, `findEntityTranslations`, `findServedEntityTranslations`) and the erase hook (`forgetTranslator`).
- `./config` supplies the config slice listed in the manifest's `config`.
- `@kernel/registry` supplies the `AppModule` type, `resolveTranslatables` and `resolveLanguageNeutralReads`.
- `@kernel/translation` supplies `registerTranslationPort`.
- `@kernel/access/query` supplies `hasAnonymousReadScope`.
- `@infrastructure/i18n` supplies `registerLocaleOverrideProvider`. The `overrides.ts` file in that package is also a neighbor of this module.
- `@infrastructure/http/middlewares/locale` supplies `setLanguageNeutralReads`, which tells `attachLocale` which reads carry no language.
- `tests/integration/erasure.test.ts` is listed as a neighbor. The file's `erase` hook is part of the erasure path.

## Notes
- Ports are registered inside `onRegistered`, not at import time. Importing the file (for a type or a test) installs nothing.
- Per the header, nothing outside this module imports `localeService` or the model types. Other code reaches i18n through `@infrastructure/i18n`. The `app` tier is the one exception, because it alone can see which modules exist.
- `personalData.collect` always resolves `undefined`, so `translationAttribution` appears in no export. Only `erase` does anything: it forgets the translator's user id (`translatedBy`) via `forgetTranslator`.
- `languageNeutralReads` exists because `attachLocale` runs before routing.
