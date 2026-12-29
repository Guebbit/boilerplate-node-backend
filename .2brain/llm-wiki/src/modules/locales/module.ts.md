---
source: src/modules/locales/module.ts
source_sha256: a666556d0f44b481dcf1924be3c64e941f88b3c6eb99eaff95f3767595196995
context_sha256: b996337777e4d84d14478174b1ade6c72d793bdee50050afea3573031638b1b6
generated_at: 2026-12-29T06:29:56.679712+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/locales/module.ts

## Purpose
Manifest entry for the `locales` module. It declares the module's routes, config slice, language-neutral read paths, own locale files, and personal-data handling. It also wires the module into the kernel once all modules are known. The module has two tiers that never merge: deployed files loaded into i18next at boot, and runtime overrides stored per (language, app, key). Neither is awaited on the request path, so a database outage only leaves the overlay stale.

## Key elements
- **`onRegistered(modules)`**: runs once every enabled module is known, and does four things:
  - Calls `registerLocaleOverrideProvider(() => localeService.readLocaleOverlay())`, so admin-entered overrides reach `t()` through `@infrastructure/i18n`.
  - Calls `registerTranslationPort({...})` with this module's implementation of the kernel translation port:
    - `resolve`, `removeAll`, `search` and `readServed` come from `translationRepository`. `readServed` and `readAll` map the repository rows to a `Map` of locale to fields.
    - `plan` and `write` are `planForPort` and `writeForPort`.
    - `readAll` reads all of an entity's translations.
    - `canPreviewDrafts` is `!hasAnonymousReadScope(localeService.callerScope, caller)`.
  - Calls `localeService.setTranslatables(resolveTranslatables(modules))`.
  - Calls `setLanguageNeutralReads(resolveLanguageNeutralReads(modules))` for the locale middleware.
- **Default export (`satisfies AppModule`)**:
  - `name: 'locales'`.
  - `mounts`: the `router` at `/locales`.
  - `languageNeutralReads`: `/locales`, `/locales/apps`, `/locales/{locale}`, `/locales/{locale}/messages` and `/locales/{locale}/dictionary`.
  - `config`: `[localesConfig.slice]`.
  - `onRegistered`.
  - `locales`: the module's own `locales` directory, `path.join(__dirname, 'locales')`.
  - `personalData`: one `translationAttribution` section.

## Relationships
- `./routes` supplies `router`. `./config` supplies `localesConfig.slice`.
- `./services` supplies `localeService` for the overlay, the callerScope and the translatables. `./services/translations` supplies `planForPort` and `writeForPort`. `./repository` supplies `translationRepository`, which backs most port methods and `forgetTranslator`.
- `@kernel/registry` provides the `AppModule` type, `resolveTranslatables` and `resolveLanguageNeutralReads`. `@kernel/translation` provides `registerTranslationPort`. `@kernel/access/query` provides `hasAnonymousReadScope`.
- `@infrastructure/i18n` receives the override provider. The `locale` middleware in `@infrastructure/http/middlewares` receives the language-neutral reads.
- `tests/integration/erasure.test.ts` is a neighbor, and the personal-data erasure hook here is relevant to it.
- `openapi.yaml` and `overrides.ts` are graph neighbors, but this file doesn't reference them directly.

## Notes
- Ports are registered in `onRegistered`, not at import time. Importing this file, for a type or a test, doesn't install them.
- Outside this module, everything reaches i18n through `@infrastructure/i18n`. The `app` tier is the one exception, since it alone may see which modules exist and so supplies the `translatables` lookup.
- `personalData`: `translatedBy` is a staff user-id pointer set on `update:Translation` actions. `erase` calls `translationRepository.forgetTranslator(userId, session)`. `collect` resolves `undefined`, so the section appears in no export.
- The module ships its own `locales` copy so that its 409 key-collision messages reach admins in their requested language.
