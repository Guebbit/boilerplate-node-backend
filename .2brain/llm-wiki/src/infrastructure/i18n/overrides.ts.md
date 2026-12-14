---
source: src/infrastructure/i18n/overrides.ts
source_sha256: 8c093845d38775d5e07dce9d3bca5fa9db28c4b0a9225f1024778ee63c89a43d
context_sha256: b9aa0eadae3ce9211632edbeeb4e0e309e7a91e325f175ccd3c796cde62f6340
generated_at: 2026-12-14T07:56:17.708155+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/i18n/overrides.ts

## Purpose
Implements the database overlay for i18n: admin-edited copy layered on top of the deployed dictionary files, plus which registered languages are switched on or off. A single refresh fills both, so the copy and the served-language list always come from the same read. Nothing is awaited on the request path, and only languages with a deployed dictionary file can be overridden.

## Key elements
- `LocaleOverlay` — shape of one refresh: `overrides` (nested per-locale trees), `activeTags`, `inactiveTags`.
- `LocaleOverrideProvider` — `() => Promise<LocaleOverlay>`; a rejection leaves the last good overlay in place.
- `registerLocaleOverrideProvider(provider?)` — sets (or clears) the provider. Unregistered is the default and valid state.
- `isLocaleOverrideAvailable()` — true if a provider is registered.
- `refreshLocaleOverrides()` — calls the provider, applies the overlay, and never rejects (failures are logged and the last overlay is kept). No-op if no provider is set.
- `resetLocaleOverrides()` — restores every supported language to its file baseline and resets served languages. Intended for shutdown and tests.
- `getOverrideRefreshMs()` — reads `NODE_LOCALE_OVERRIDE_REFRESH_MS` from `localeConfig()`.
- `startLocaleOverrideRefresh()` / `stopLocaleOverrideRefresh()` — start or stop an unref'd `setInterval` that calls `refreshLocaleOverrides`. Start is idempotent.
- Internal: `restoreFileBaseline`, `applyLocaleOverrides`, `applyLocaleOverlay`.

## Relationships
- `./catalog` — supplies `listSupportedLocales` and `readLocaleDictionary`, which define the file baseline and which locales may be overridden.
- `./served` — `setServedLanguages` and `resetServedLanguages` are called to apply the active and inactive tags.
- `@infrastructure/i18n/config` — `localeConfig()` provides the refresh interval.
- `@infrastructure/adapters/logger` — used for warnings on skipped locales and failed refreshes.
- `i18next` — overrides are written with `addResourceBundle`.
- The provider is supplied by the composition root (see the boot files and `server-lifecycle.ts` for start and stop wiring). Tests are in `overrides.test.ts` and `served.test.ts`.

## Notes
- Each refresh first restores every supported language to its file baseline, then merges overrides. This way, deleting a language's last override restores it. The restore is synchronous so nothing sees the baseline in between.
- The merge uses `deep` and `overwrite` both set to true, so an override replaces one leaf and leaves the rest of its namespace intact.
- Overrides arrive already nested. Only the translation module expands dotted keys safely (it refuses `__proto__` and ambiguous string/group keys), so this file must not redo that.
- Override rows for locales without a deployed dictionary are skipped, with a logged warning.
- A failed refresh keeps the last good overlay. `resetLocaleOverrides` is the only path that clears it.
- The refresh timer deliberately does not use `withLease`. The i18next bundle is per process, so every process must apply the update itself. A lease would starve the other copies of the app.
- Edits made on another worker can be served stale for up to one refresh interval. The comments mention a 60s window.
