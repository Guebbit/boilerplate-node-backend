---
source: tests/unit/infrastructure/i18n/context.test.ts
source_sha256: d9e8b7b596b89137089ad6706679015787745aab4e4c9ce133e971c670cdb1e1
context_sha256: 0b5d3677033c4cef88ff76070a9dad3b8f44e7682e5dfe365a1247bc76b93bc3
generated_at: 2026-12-14T09:09:47.114487+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/i18n/context.test.ts

## Purpose
Unit tests for the request-scoped translation function `t` and the `AsyncLocalStorage` behind it. They check two directions: inside a scope the ambient `t` uses the scope's locale, and outside any scope it falls back to the global instance. The interleaving cases exist to catch the failure that only appears under concurrency: one request answered in another's language.

## Key elements
- **`describe('the ambient t')`**: the single suite, with five tests.
- **Scope resolution**: inside `runWithLocale('it', ...)`, `t('notes.not-found')` returns the Italian string. `getCurrentLocale()` returns `'it'`, and `getLocaleContext()?.locale` is `'it'`.
- **Global fallback**: outside any scope, `getLocaleContext()` is expected to be undefined (`toBeUndefined`) and `t` returns the English string. This keeps jobs, workers and scripts working.
- **Await survival**: the scope is still visible after `await Promise.resolve()` and a `setImmediate` hop.
- **Overlap isolation**: an `it` scope and an `en` scope run under `Promise.all`, with different numbers of `setImmediate` hops so they interleave. Each must get its own translation.
- **No global mutation**: `createLocaleContext('it')` leaves `getCurrentLocale()` unchanged.
- **Expected values**: read from the notes module's English and Italian locale JSON files (imported as `enNotes` and `itNotes`, key `notes['not-found']`) rather than hardcoded.

## Relationships
- Imports `createLocaleContext`, `getCurrentLocale`, `getLocaleContext`, `runWithLocale` and `t` from `@infrastructure/i18n`. That is the public entry, `src/infrastructure/i18n/index.ts`.
- Those exports exercise the implementation in `src/infrastructure/i18n/context.ts`, which holds the `AsyncLocalStorage` and the context logic.
- Depends on the notes module's locale JSON files for the expected strings.

## Notes
- Tests use `setImmediate` task hops instead of timers. They cross the same async boundary without depending on wall-clock timing.
- The test names the interleaving case as the reason this code is its own file. A test that does not deliberately provoke concurrency cannot reveal the bug.
- The fallback test relies on no ambient scope being active, so it must run outside any `runWithLocale`.
