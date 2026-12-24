---
source: src/infrastructure/i18n/overrides.ts
source_sha256: 8c093845d38775d5e07dce9d3bca5fa9db28c4b0a9225f1024778ee63c89a43d
context_sha256: 6da793c308a8c58f98075a8f5c8ce7dda0249e7f091723dd5f373f2ba2056db7
generated_at: 2026-12-24T23:31:13.829788+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/i18n/overrides.ts

## Purpose
Implements the database overlay for i18n. It layers admin-edited copy on top of the deployed dictionaries from `./catalog`. It also tracks which registered languages are switched on or off, via `./served`. One refresh fills both, so the copy and the served-language list always come from the same read. Nothing here is awaited on the request path. Every refresh restores the file baseline before re-applying overrides. Only languages with a deployed dictionary file can be overridden.

## Key elements
- `LocaleOverlay` — what one refresh returns: `overrides` (nested trees keyed by locale), `activeTags`, `inactiveTags`. Overrides are nested because only the translation module can safely expand dotted keys (it refuses `__proto__` and ambiguous string/group keys).
- `LocaleOverrideProvider` — `() => Promise<LocaleOverlay>`. If it rejects, the last good overlay stays in place.
- `registerLocaleOverrideProvider(provider?)` — sets or replaces the provider. Passing nothing clears it. Unregistered is the default and valid state.
- `isLocaleOverrideAvailable()` — returns true if a provider is registered. The caller uses it to decide whether to start the timer.
- `refreshLocaleOverrides()` — pulls the overlay and applies it. It never rejects: failures are logged with `logger.warn` and the last overlay is kept. It is a no-op without a provider.
- `resetLocaleOverrides()` — restores every supported language to its file baseline and calls `resetServedLanguages()`. It is meant for shutdown and tests.
- `getOverrideRefreshMs()` — reads `NODE_LOCALE_OVERRIDE_REFRESH_MS` from `localeConfig()`.
- `startLocaleOverrideRefresh()` / `stopLocaleOverrideRefresh()` — start and stop the interval timer. Start is idempotent, and the timer is `unref`'d.
- Internal helpers:
  - `restoreFileBaseline` — re-adds each supported locale's dictionary to the i18next `translation` namespace with deep merge and overwrite.
  - `applyLocaleOverrides` — restores the baseline, then deep-merges each override tree into i18next. It skips locales with no deployed file and logs a warning listing them.
  - `applyLocaleOverlay` — applies the overrides, then calls `setServedLanguages(activeTags, inactiveTags)`.

## Relationships
- `./catalog` supplies `listSupportedLocales` and `readLocaleDictionary` for the baseline.
- `./served` receives `setServedLanguages` and `resetServedLanguages`.
- `./config` supplies `localeConfig()` for the refresh interval.
- `@infrastructure/adapters/logger` is used for warnings.
- `i18next` is mutated directly through `addResourceBundle`.
- Per its neighbor list, the composition and boot code (`src/app/process-boot.ts`, `src/app/boot-rendering.ts`) and `src/infrastructure/runtime/server-lifecycle.ts` sit alongside it in the graph. The file itself only says that the composition root registers the provider, and that the shutdown path stops the timer.
- `src/infrastructure/i18n/index.ts` is the i18n module entry point.
- Tests are in `tests/unit/infrastructure/i18n/overrides.test.ts` and `served.test.ts`. Design notes are in `docs/understand/i18n.md#database-overrides`.

## Notes
- A failed refresh keeps stale copy on purpose. It does not revert to the file baseline, so a Mongo outage does not make copy flip back.
- Every supported language is restored on each apply, not only those with overrides. This is why deleting a language's last override takes effect. The restore is synchronous, so nothing sees a language briefly back on its baseline.
- The refresh deliberately does NOT use `withLease`. i18next resource bundles are per process, so each process must apply updates itself. A lease would starve the other copies. If the roughly 60s staleness window becomes a problem, the suggested fix is a domain event broadcast, which this repo does not have today.
- The i18next merge uses `deep = true` and `overwrite = true`. An override names one leaf, so the other keys in its namespace survive, and the database copy wins.
- The `logger.warn` calls are wrapped in Stryker disable/restore comments, so they are excluded from mutation testing.
