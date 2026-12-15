---
source: scenarios/locales.ts
source_sha256: 98c4785a7687e19ffda9f7befd9dc2b49d316df7932bbb5b9e3db1f9a64551fa
context_sha256: 26ece4744dcca4c3424bdbfc1b58dc64913e6489697ed332ede5f95759908021
generated_at: 2026-12-14T09:51:15.714156+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/locales.ts

## Purpose
Defines the dynamic locale tier's slice of the demo dataset: five languages and seven translated entries, each chosen to exercise a distinct state a language or its entries can be in. It also provides the seed function that inserts them. `revision` is set explicitly on the fixtures because these rows bypass the repository call that normally bumps it.

## Key elements
- `SEED_LOCALE_TAGS` (internal): names each seeded language by role.
  - `source`: the deployment's fallback locale, from `getFallbackLocale()`.
  - `downloadable` (`es`): exists only as rows, with no deployed file.
  - `answerable` (`it`): deployed as files and also registered here, so its API copy can be overridden.
  - `draft` (`fr`): being translated and not published.
  - `empty` (`ja`): registered but not yet translated.
- `localeFixtures`: the five locales, built with `makeLocale` and fixed ids. English has no `revision` and no entries. French and Japanese are inactive. Spanish, French and Italian have `revision: 1`.
- `LOCALE_ENTRIES` / `LocaleEntryRow` (internal): seven rows as `[id, locale, app, key, value]`, grouped by what each demonstrates.
  - Spanish frontend: one row.
  - Spanish backend: two rows that are stored and valid but not applied, because Spanish has no deployed dictionary.
  - Italian backend: two rows that override real strings in Italian's deployed dictionary file.
  - French frontend: two rows, proving `active: false` hides real content.
- `localeEntryFixtures`: `LOCALE_ENTRIES` mapped through `makeLocaleEntry`, resolving each tag via `SEED_LOCALE_TAGS` and each app via `backendApp()` or `frontendApp()`.
- `seedLocalesCollection` (internal): inserts languages first, then entries, using `insertIfAbsent`. Returns the combined `SeedOutcome[]`.
- `moduleFixture`: `{ seed: seedLocalesCollection, baseline: true }`, the module's entry in the fixture table.

## Relationships
- `@scenarios/seed` (`scenarios/seed.ts`): supplies `insertIfAbsent` and the `SeedOutcome` type.
- `@infrastructure/i18n` (`src/infrastructure/i18n/index.ts`): `getFallbackLocale()` supplies the source tag.
- `@modules/locales/factories`: `makeLocale` and `makeLocaleEntry` build the fixture objects.
- `@modules/locales/apps`: `backendApp` and `frontendApp` supply the app value on each entry.
- `@modules/locales/repository`: `localeRepository` and `localeEntryRepository` are the insert targets.
- Consumers: the file's comments say `moduleFixture` is collected into `moduleFixtures` (`./module-fixtures`) and run by the furnished seed, also behind `shop`. `tests/cross-cutting/scenario-fixtures.test.ts` and `src/modules/locales/tests/unit/service.test.ts` are listed as graph neighbors, but their use of these exports is not visible here.
- The comments mention `applyLocaleOverrides` and `mergeCapabilities`. The fixtures are designed around their behavior. `src/infrastructure/i18n/catalog.ts` is also a neighbor, but this file does not reference it directly.

## Notes
- Seeding order matters. Entries name their language by tag, and an entry landing before its language would publish a dictionary the manifest doesn't list.
- `baseline: true` means the `blank` scenario also seeds this module. A spec that creates its own product still needs the fallback language active.
- The comments say `npm run regenerate` picks up `moduleFixture` into a generated module-fixtures file, so deleting this file deletes the entry.
- Entry ids are hand-assigned, not derived. Each group has its own hex band, and the bands don't run on from one another.
- English is the source text for the product catalogue and has no `translations` rows. The other languages' rows are validated against the languages registered here, per the comment referencing `./products`.
