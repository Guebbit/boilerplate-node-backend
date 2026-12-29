---
source: src/infrastructure/i18n/overrides.ts
source_sha256: 8c093845d38775d5e07dce9d3bca5fa9db28c4b0a9225f1024778ee63c89a43d
context_sha256: 541b22f54ae5624eef6f98bc6d7d9285aec84dc4b1c99477bcd0af6420b898ac
generated_at: 2026-12-29T06:08:58.299302+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/i18n/overrides.ts

## Purpose

This file holds the database overlay for i18n. Admin-edited copy is layered on top of the deployed dictionaries in `./catalog`. The same overlay also says which registered languages are switched on or off (`./served`). A single provider call fills both, so the copy and the served-language list always come from the same read. Nothing here is awaited on the request path. Only languages that have a deployed dictionary file can be overridden.

## Key elements

- `LocaleOverlay` is the shape of one refresh. It has `overrides` (already-nested trees keyed by locale), `activeTags` and `inactiveTags`.
- `LocaleOverrideProvider` is `() => Promise<LocaleOverlay>`. If it rejects, the last good overlay stays in place.
- `registerLocaleOverrideProvider(provider?)` sets or clears the provider. Having no provider is the valid default.
- `isLocaleOverrideAvailable()` reports whether a provider is registered.
- `refreshLocaleOverrides()` reads the overlay and applies it. It never rejects: failures are logged with `logger.warn` and the last overlay is kept. If no provider is registered, it resolves immediately.
- `resetLocaleOverrides()` restores every supported language to its file baseline and calls `resetServedLanguages()`. It is meant for shutdown and tests.
- `getOverrideRefreshMs()` returns `NODE_LOCALE_OVERRIDE_REFRESH_MS` from `localeConfig()`.
- `startLocaleOverrideRefresh()` starts an `unref`'d `setInterval` that calls `refreshLocaleOverrides`. Calling it again while a timer exists does nothing.
- `stopLocaleOverrideRefresh()` clears the timer.
- Internal helpers:
  - `restoreFileBaseline` re-adds each supported locale's dictionary via `i18next.addResourceBundle`.
  - `applyLocaleOverrides` restores the baseline, then deep-merges overrides over it with overwrite on.
  - `applyLocaleOverlay` applies the overrides, then calls `setServedLanguages(activeTags, inactiveTags)`.

## Relationships

- `./catalog` supplies `listSupportedLocales` and `readLocaleDictionary`, the file baseline.
- `./served` supplies `setServedLanguages` and `resetServedLanguages`, which record which languages are on or off.
- `./config` supplies `localeConfig()`, which gives the refresh interval. The field comes from `src/infrastructure/config/fields.ts`.
- `@infrastructure/adapters/logger` is used for warnings.
- `i18next` is the store that gets mutated.
- The locales module (`src/modules/locales/module.ts`, `services/overlay.ts`, `services/messages.ts`) is the provider side. The comments say the translation module does the nested key expansion. These files themselves do not show who calls `registerLocaleOverrideProvider`.
- The boot and shutdown files (`src/app/boot-rendering.ts`, `src/app/process-boot.ts`, `src/infrastructure/runtime/server-lifecycle.ts`) sit alongside this file in the dependency graph. The file's comments say the timer starter, the shutdown path and tests are the callers of the refresh and reset functions.
- The integration tests for translations, draft-language preview and note translation export also neighbor this file, and the draft-language preview test is likely to exercise it.

## Notes

- Overrides arrive already nested. The infrastructure layer deliberately does not expand dotted keys, because only the translation module can do it safely (it refuses `__proto__` and rejects ambiguous string/group keys).
- Every refresh first restores all supported languages to the file baseline. Removing a language's last override therefore reverts it. This happens synchronously, so nothing observes a half-reset state.
- Overrides stored for locales with no deployed dictionary file are skipped, and a warning lists them.
- The refresh is deliberately not behind `withLease`. The i18next bundle is per process, so every process must apply the update itself. A lease would leave N-1 workers stale. The comments say that if the staleness window of about 60s stops being acceptable, the fix would be a domain-event broadcast. The repo has no such primitive today.
- A failed refresh keeps the last good overlay instead of reverting to files. `resetLocaleOverrides` is not on that path.
- Mutation-testing regions around the log calls are marked with `Stryker disable`/`restore` comments.
