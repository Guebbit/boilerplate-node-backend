---
source: src/infrastructure/i18n/overrides.ts
source_sha256: 8c093845d38775d5e07dce9d3bca5fa9db28c4b0a9225f1024778ee63c89a43d
context_sha256: 8b33f1cb65ef485c95422dadfe5e6dd486dc981bd3f3e5a678b5fa2dd291d7ca
generated_at: 2026-12-29T05:20:30.418724+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/i18n/overrides.ts

## Purpose
Implements the database overlay for i18n. Admin-edited copy is layered on top of the deployed dictionary files, and registered languages can be switched on or off. A single refresh loads both, so the copy and the served-language list always come from the same read. Nothing here is awaited on the request path. Only a language with a deployed dictionary file can be overridden.

## Key elements
- `LocaleOverlay` is the shape of one refresh result. It has `overrides` (nested trees keyed by locale), `activeTags` and `inactiveTags`.
- `LocaleOverrideProvider` is an async function returning a `LocaleOverlay`. The composition root supplies it.
- `registerLocaleOverrideProvider(provider?)` sets or clears the provider. Having none registered is the valid default, and unit tests rely on it.
- `isLocaleOverrideAvailable()` reports whether a provider is registered.
- `refreshLocaleOverrides()` pulls the overlay and applies it. It never rejects. On failure it logs a warning and keeps the last good overlay. With no provider it resolves immediately.
- `resetLocaleOverrides()` restores every supported language to its file baseline and clears the served-language state. It is meant for shutdown and tests.
- `getOverrideRefreshMs()` reads `NODE_LOCALE_OVERRIDE_REFRESH_MS` from `localeConfig()`.
- `startLocaleOverrideRefresh()` starts an `unref`'d `setInterval` that calls the refresh. Calling it again while a timer exists does nothing.
- `stopLocaleOverrideRefresh()` clears the interval.

## Relationships
- `./catalog` supplies `listSupportedLocales` and `readLocaleDictionary`, which are used to rebuild the file baseline.
- `./served` supplies `setServedLanguages` and `resetServedLanguages`. Each overlay applies the active and inactive tags through them.
- `./config` supplies `localeConfig()` for the refresh interval.
- `@infrastructure/adapters/logger` is used for the warnings: overrides stored for unsupported languages, and a failed refresh.
- `i18next` is mutated directly through `addResourceBundle` on the `translation` namespace.
- The composition and lifecycle files (`src/app/boot-rendering.ts`, `src/app/process-boot.ts`, `src/infrastructure/runtime/server-lifecycle.ts`) are listed as neighbors. The code doesn't show which of them registers the provider, starts the timer or stops it. The comments only say that the composition root supplies the provider and that the shutdown path stops the timer.
- Tests are in `tests/unit/infrastructure/i18n/overrides.test.ts` and `served.test.ts`.

## Notes
- Each refresh first restores every supported language from its files, then merges the overrides with `deep` and `overwrite` both true. This is why deleting a language's last override reverts it. The restore is synchronous, so nothing sees a half-restored state.
- Override rows for locales with no deployed dictionary are skipped, and one warning lists them.
- Overrides arrive already nested. Only the translation module can expand dotted keys safely, because it refuses `__proto__` and rejects ambiguous string/group keys. `infrastructure` therefore must not redo that expansion.
- The refresh timer deliberately does not use `withLease`. The i18next resource bundle is per process, so every process has to apply the update itself. A lease would starve the other copies. If the staleness window ever stops being acceptable, the file suggests a domain-event broadcast, which this repo doesn't have yet.
- Provider and timer state are module-level variables.
- The `// Stryker disable all` markers wrap the logger calls.
