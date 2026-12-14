---
source: tests/unit/infrastructure/i18n/overrides.test.ts
source_sha256: 4502b1a9cb0bc5fd47a8356908d57828af1581a8777d81965e01d8a5601cf3c3
context_sha256: 5cee89e49fadd2f8a19f9b2ea54e8e2429c00d940f1962bf4b36297b163651ed
generated_at: 2026-12-14T09:10:06.783681+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/i18n/overrides.test.ts

## Purpose
Unit tests for the i18n override overlay: provider-supplied translation overrides layered on top of the deployed locale JSON files. It checks that the files still work standalone, that overrides don't accumulate across refreshes, that languages without a deployed file are skipped, and that the periodic refresh timer behaves correctly.

## Key elements
- `overlayOf(overrides, activeTags, inactiveTags)`: helper that builds a `LocaleOverlay` provider answer (empty by default).
- `describe('locale overrides')`: covers refresh behavior:
  - With no provider, `t()` resolves from the deployed files.
  - A stored override wins over the file.
  - Deep merge keeps the sibling keys of an overridden key.
  - A deleted override stops answering, because a refresh restores the baseline first.
  - A failing provider keeps the last good overlay, and `refreshLocaleOverrides()` still resolves.
  - Overrides for a language with no deployed dictionary (`pt`) are ignored.
  - An override for `it` does not affect `en`.
- `describe('the override refresh interval')`: uses Jest fake timers.
  - `getOverrideRefreshMs()` reads `NODE_LOCALE_OVERRIDE_REFRESH_MS`, defaults to 60 000 ms, and throws for `0`, negative or non-numeric values.
  - `startLocaleOverrideRefresh()` calls the provider once per period.
  - Repeated starts run only one timer.
  - `stopLocaleOverrideRefresh()` halts the timer, allows a restart, and is safe to call when never started.
- `describe('isLocaleOverrideAvailable')`: false with no provider registered, true once one is.

## Relationships
- Imports everything under test from `@infrastructure/i18n` (the barrel `src/infrastructure/i18n/index.ts`): `refreshLocaleOverrides`, `registerLocaleOverrideProvider`, `resetLocaleOverrides`, `start/stopLocaleOverrideRefresh`, `getOverrideRefreshMs`, `isLocaleOverrideAvailable`, `t`, `listSupportedLocales`, `loadLocaleResources` and the `LocaleOverlay` type. These are implemented in the sibling modules, chiefly `overrides.ts`, with the catalog (`catalog.ts`) and request context (`context.ts`) behind the same index.
- Uses `setEnvironment` from `@tests/environment` (`tests/support/environment.ts`) to set `NODE_LOCALE_OVERRIDE_REFRESH_MS`.
- Calls `i18next` directly to initialise it and to inspect bundles and fixed-language translators.

## Notes
- `i18next` is re-initialised in every `beforeEach` of the first suite because `addResourceBundle` mutates global state, and a leaked override would make test results depend on order. `afterEach` unregisters the provider and calls `resetLocaleOverrides()`.
- The expected baseline strings come from the English locale JSON file, which the test imports directly. The header comment also points to `served.test.ts` for how unsupported languages are still served with fallback wording.
- The refresh interval is the staleness window between workers, because there is no broadcast.
- The comment on `isLocaleOverrideAvailable` says `app.ts` checks it before starting the refresh timer.
