---
source: tests/cross-cutting/scenario-fixtures.test.ts
source_sha256: ea9f60c953e22fd20b5b157e24e903c62295632d5da7017ca446d8639a3d2485
context_sha256: 7b2dd48e708e3e7c3863a59aa6da52f6f3f2b98e9907d63af562fde003d4431f
generated_at: 2026-12-14T13:00:36.404241+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/scenario-fixtures.test.ts

## Purpose
Database-free tests that check two invariants of the locale scenario fixtures, which no other guard covers. The file reads the fixtures directly, not a seeded database. Its header lists the claims that other mechanisms already enforce, such as integration tests, a unique index, unit tests and TypeScript types. It deliberately holds none of them. It also avoids "census" assertions, such as counting fixtures, because those record a choice instead of a rule and fail on every legitimate edit.

## Key elements
- **`gives every seeded locale entry a language the dataset also registers`**: builds a set of `tag`s from `localeFixtures` and collects any `localeEntryFixtures` entry whose `locale` is not in it. It expects the orphan list (`"locale: key"` strings) to be empty. Entries name their language by tag, so the build's dangling-reference sweep, which matches keys ending in `Id`, can't catch this.
- **`never lets one locale entry key prefix another in the same tree`**: groups entry keys by `(locale, app)`, using `app ?? ''`. It flags any key for which another key in the same group starts with that key followed by `.`, and expects no collisions. For example, `products.list` next to `products.list.title` can't form a single tree. The header says `GET /locales/:locale/messages` throws for a language that holds such a pair. The unique index doesn't catch it because the keys aren't duplicates.

## Relationships
- Imports `localeEntryFixtures` and `localeFixtures` from `@scenarios/locales` (`scenarios/locales.ts`). That is the only data source, and both tests are pure functions of those two arrays.
- The prefix test's grouping mirrors the `(locale, app)` scope that `@modules/locales/repository` builds trees over. That module is only referenced in a comment and isn't imported.

## Notes
- There is no database, seeding or setup. `it` and `expect` are used without imports, so they come from a global test runner.
- Grouping by `app` means two apps may each hold a key that the other one prefixes.
- Don't add fixture-count assertions here. The header says they are intentionally excluded.
