---
source: tests/unit/infrastructure/i18n/context.test.ts
source_sha256: 5cf034b56c0e5f4fcc798b59b32da0fe0dca7ef3311fa1b21b9497dd516fca19
context_sha256: 0b5d3677033c4cef88ff76070a9dad3b8f44e7682e5dfe365a1247bc76b93bc3
generated_at: 2026-12-14T13:53:10.981152+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/i18n/context.test.ts

## Purpose
Unit tests for the request-scoped `t` and the `AsyncLocalStorage` behind it in the i18n infrastructure. They check that inside a scope the ambient `t` uses the scope's locale. Outside any scope it must silently use the global instance. They also check that overlapping scopes don't leak into each other. That leak is the "one request answered in another's language" bug, which only shows up under concurrency.

## Key elements
- **`describe('the ambient t')`**: the only suite. It has five cases:
  - **Scope resolution**: `runWithLocale('it', …)` makes `t('users.not-found')` return the Italian string. `getCurrentLocale()` returns `'it'`, and `getLocaleContext()?.locale` is `'it'`.
  - **No scope**: `getLocaleContext()` is expected to be absent (asserted with `toBeUndefined`), and `t` returns the English string from the global instance.
  - **Async survival**: the scope persists across `await Promise.resolve()` and a `setImmediate` hop.
  - **Interleaving**: an `'it'` scope and an `'en'` scope run under `Promise.all`. The `'it'` scope waits two `setImmediate` hops and the `'en'` scope waits one, so they overlap. Each must get its own translation.
  - **No global mutation**: `createLocaleContext('it')` leaves `getCurrentLocale()` unchanged.
- **Expected values**: read from the users module's English and Italian locale JSON files (imported as `enUsers` and `itUsers`, key `users['not-found']`), not hardcoded.

## Relationships
- Imports `createLocaleContext`, `getCurrentLocale`, `getLocaleContext`, `runWithLocale` and `t` from the `@infrastructure/i18n` barrel (`src/infrastructure/i18n/index.ts`). The scoping logic itself is in `src/infrastructure/i18n/context.ts`, which is the code under test.
- Also depends on the users module's locale JSON files for its expected strings. These are not part of the graph neighbors.

## Notes
- The tests use `setImmediate` instead of timers, so they cross a real async boundary without depending on wall-clock timing.
- The interleaving test is the one that catches the concurrency bug. A test without deliberate overlap would not.
- Because the expected strings come from the JSON files, the tests only fail if the two locales' `users.not-found` values are the same string. Otherwise they would pass either way.
