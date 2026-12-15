---
source: src/infrastructure/i18n/overrides.ts
source_sha256: 8c093845d38775d5e07dce9d3bca5fa9db28c4b0a9225f1024778ee63c89a43d
context_sha256: bac5b961e00effe713960203316759dbe3f8bd2ec288f12f1b732c094d9def84
generated_at: 2026-12-14T10:47:28.891511+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/i18n/overrides.ts

## Purpose
Holds the database overlay for i18n: admin-edited copy layered over the deployed dictionaries in `./catalog`, plus which registered languages are switched on or off (`./served`). One refresh fills both, so copy and served-language state never come from two different reads. Nothing here is awaited on the request path, and only languages with a deployed dictionary file can be overridden.

## Key elements
- `LocaleOverlay` — result of one provider read: `overrides` (nested trees keyed by locale), `activeTags`, `inactiveTags`.
- `LocaleOverrideProvider` — `() => Promise<LocaleOverlay>`; supplied by the composition root.
- `registerLocaleOverrideProvider(provider?)` — sets (or clears) the provider. Unregistered is the valid default.
- `isLocaleOverrideAvailable()` — true when a provider is registered.
- `refreshLocaleOverrides()` — calls the provider and applies the overlay. Never rejects. With no provider it resolves immediately. On failure it logs a warning and keeps the last good overlay.
- `resetLocaleOverrides()` — restores every supported language to its file baseline and resets served languages. Meant for shutdown and tests.
- `getOverrideRefreshMs()` — reads `NODE_LOCALE_OVERRIDE_REFRESH_MS` from `localeConfig()`.
- `startLocaleOverrideRefresh()` / `stopLocaleOverrideRefresh()` — start or stop an `unref`'d interval that calls `refreshLocaleOverrides`. Starting is idempotent.
- Internal: `restoreFileBaseline`, `applyLocaleOverrides` and `applyLocaleOverlay` do the apply step.

## Relationships
- `src/infrastructure/i18n/catalog.ts` supplies `listSupportedLocales` and `readLocaleDictionary`, used to restore the baseline and to decide which locales can be overridden.
- `src/infrastructure/i18n/served.ts` supplies `setServedLanguages` and `resetServedLanguages`, which receive the active and inactive tags.
- `src/infrastructure/i18n/config.ts` supplies `localeConfig()` for the refresh interval.
- `src/infrastructure/adapters/logger.ts` is used to warn about skipped locales and failed refreshes.
- It writes directly to `i18next`'s `translation` resource bundles.
- The provider is registered from the outside, and `src/modules/locales/module.ts`, `src/modules/locales/services/overlay.ts` and `src/modules/locales/services/messages.ts` are the likely source. The file itself only states that a composition root supplies it. Overrides arrive already nested because only the translation module can safely expand dotted keys.

## Notes
- Each refresh restores every supported language to its file baseline before re-applying overrides. Deleting a language's last override therefore reverts it. The restore and apply steps are synchronous, so nothing sees a half-restored language.
- Overrides are merged with `deep` and `overwrite` both true, so an override replaces one leaf and the rest of its namespace survives.
- Overrides stored for locales with no deployed dictionary are skipped, with a warning.
- A failed refresh keeps the last good overlay. Only `resetLocaleOverrides` clears it.
- The refresh timer is deliberately not behind `withLease`. `i18next` bundles are per process, so every process must apply the update itself. The staleness window is the refresh interval, and the file names 60s as the current expectation.
- `refreshLocaleOverrides` is called at boot, on the timer and after admin writes. The file's own comment says none of these callers has a user to report errors to.
- Docs: `docs/understand/i18n.md#database-overrides`.
