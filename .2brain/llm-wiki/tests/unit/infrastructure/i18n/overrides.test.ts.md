---
source: tests/unit/infrastructure/i18n/overrides.test.ts
source_sha256: 4502b1a9cb0bc5fd47a8356908d57828af1581a8777d81965e01d8a5601cf3c3
context_sha256: 5cee89e49fadd2f8a19f9b2ea54e8e2429c00d940f1962bf4b36297b163651ed
generated_at: 2026-12-14T13:53:35.226211+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/i18n/overrides.test.ts

## Purpose
Unit tests for the i18n override overlay, the layer that lets stored overrides (supplied by a registered provider) replace the translations in the deployed locale files. The tests cover three properties: the deployed files still work with no provider or a failing one, overrides don't accumulate (a refresh restores the baseline before re-applying), and languages with no deployed file are skipped. They also cover the periodic refresh timer and the provider-availability check.

## Key elements
- **`overlayOf(overrides, activeTags, inactiveTags)`**: local helper that builds a `LocaleOverlay` provider answer. Every argument defaults to empty.
- **`describe('locale overrides')`**: behavior of `refreshLocaleOverrides()`:
  - It resolves from the deployed files when no provider is registered.
  - A stored override wins over the deployed file.
  - Sibling keys of an overridden key survive, so the merge is a deep merge.
  - A deleted override stops answering.
  - A provider rejection keeps the last good overlay, and the refresh still resolves to `undefined`.
  - Overrides for a language with no deployed dictionary (`pt`) are ignored, and the `pt` bundle stays `undefined`.
  - Overriding `it` leaves `en` untouched.
- **`describe('the override refresh interval')`**: uses Jest fake timers.
  - `getOverrideRefreshMs()` reads `NODE_LOCALE_OVERRIDE_REFRESH_MS`, defaults to 60,000 ms when unset, and throws for `0`, `-1` and non-numeric values. The thrown error mentions the variable name.
  - `startLocaleOverrideRefresh()` calls the provider once per period.
  - Calling it repeatedly still runs a single timer.
  - It can be stopped and restarted.
  - `stopLocaleOverrideRefresh()` is safe when nothing was started.
- **`describe('isLocaleOverrideAvailable')`**: false with no provider registered, true after `registerLocaleOverrideProvider` is called with one.

## Relationships
- Imports everything under test from `@infrastructure/i18n` (the `src/infrastructure/i18n/index.ts` barrel): the override API (`refreshLocaleOverrides`, `registerLocaleOverrideProvider`, `resetLocaleOverrides`, the refresh start/stop and interval functions, `isLocaleOverrideAvailable`, the `LocaleOverlay` type) and the catalog and translation helpers (`listSupportedLocales`, `loadLocaleResources`, `t`). These are presumably implemented in `overrides.ts`, `catalog.ts` and `context.ts`, but the test only sees the index.
- Initialises `i18next` directly with `supportedLngs` from `listSupportedLocales()` and `resources` from `loadLocaleResources()`, then reads results through `t`.
- Uses `setEnvironment` from `@tests/environment` (`tests/support/environment.ts`) to set `NODE_LOCALE_OVERRIDE_REFRESH_MS`.

## Notes
- `i18next` is re-initialised in `beforeEach`, and the provider is reset in `afterEach`. This is deliberate, because `addResourceBundle` mutates global state and a leaked override would make test results depend on order.
- A failed refresh keeps the last good overlay instead of reverting to the files. The tests describe this as better than copy that reverts every time Mongo has a problem.
- The refresh interval is the staleness window for edits made on other workers, since there is no broadcast.
- The comments say `app.ts` checks `isLocaleOverrideAvailable()` before starting the timer. The shutdown path may call stop on a worker that never registered a provider.
