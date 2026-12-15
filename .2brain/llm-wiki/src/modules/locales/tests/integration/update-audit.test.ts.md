---
source: src/modules/locales/tests/integration/update-audit.test.ts
source_sha256: 0e2f6fd726e79fba5c4fef53d81576ae31c411e02a51a84cf296dcd0fb6c5ff3
context_sha256: ab4f4bc00ea22ca1480da9350b38a0eba37de5a17f13535aa9a84283d74ce955
generated_at: 2026-12-14T11:56:55.629525+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/locales/tests/integration/update-audit.test.ts

## Purpose
Integration tests that pin down what the locale module writes to the audit trail. A language's display fields are recorded by value (old and new). An entry's text is never recorded. For entries, the key and the fact that `value` changed are enough, because the trail is not meant to be a second copy of the dictionary.

## Key elements
- **`jest.mock('@infrastructure/observability/audit', ...)`** replaces the audit port with `auditPortMock()` from `@tests/ports`. It is a replacement, not a spy.
- **`setupTestDb()`** and **`afterEach(jest.restoreAllMocks)`** handle the DB and mock lifecycle.
- **`metadataOf(spy, action)`** returns the `metadata` of the first emitted audit entry whose `action` matches.
- **`updateLanguage` test:** metadata is `changes: { name: {from, to}, direction: {from, to} }`. The new name is trimmed (`' Spanish '` becomes `'Spanish'`).
- **`deactivateLanguage` test:** metadata is `changes: { active: { from: true, to: false } }`.
- **`updateEntry` test:** metadata is `{ locale, app, entryKey, changedFields: ['value'] }`, with no text.
- **Language lifecycle tests:**
  - `createLanguage` records `{ active: true }`.
  - `activateLanguage` records `changes.active` as `false` to `true`.
  - `removeLanguage` records `{ removedEntries, removedTranslations }` for what the cascade took (`1` and `0` in the test).
- **Entry lifecycle tests:**
  - `createEntry` and `removeEntry` record `{ locale, app, entryKey }` only.
  - `importEntries` in `merge` mode records `{ mode, app, created, updated, removed, revision }`. The test expects `created: 1`, `updated: 1`, `removed: 0` and `revision: expect.any(Number)`.

## Relationships
- `@infrastructure/observability/audit` (`src/infrastructure/observability/audit.ts`): its `emitAuditEvent` is the port that is mocked and observed.
- `src/modules/locales/audit.ts`: `localeAuditActions` supplies the action names that select which emitted row to inspect.
- `src/modules/locales/services/index.ts`: `localeService` is the code under test. Its methods are `createLanguage`, `updateLanguage`, `activateLanguage`, `deactivateLanguage`, `removeLanguage`, `createEntry`, `updateEntry`, `removeEntry` and `importEntries`.
- `src/modules/locales/repository.ts` and `src/modules/locales/factories.ts`: `localeRepository`, `localeEntryRepository`, `makeLocale` and `makeLocaleEntry` seed the database.
- `src/modules/locales/tests/unit/apps.fixture.ts`: provides the `FRONTEND` app constant.
- `tests/support/ports.ts`: provides `auditPortMock` and `observePort`.
- `tests/support/callers.ts`: provides `testCallerContext`.
- `tests/support/setup-test-db.ts`: provides `setupTestDb`.

## Notes
- Each test calls `observePort(auditPort.emitAuditEvent)` before acting, then reads the row through `metadataOf`.
- The `updateEntry` and `removeEntry` tests pass the entry id as `String(entry._id)`.
