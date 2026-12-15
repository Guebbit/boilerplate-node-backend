---
source: tests/unit/kernel/registry.test.ts
source_sha256: c2135552415dd5f63dc62deddc356c2fce861e515091c58b8d7cf65cdff8af89
context_sha256: 6e86ba404c15de79480d9fb60c5c315d92de4e2805d2d7dc154dd0f3ac325c05
generated_at: 2026-12-14T14:01:32.652962+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/kernel/registry.test.ts

## Purpose
Unit tests for the module registry in `@kernel/registry`. They check that `registerModules` calls each module's `subscribe` and that the `resolve*` helpers flatten per-module declarations into one lookup or array. They also check that duplicate keys fail at boot. The header notes there is deliberately no duplicate-name, unknown-dependency or cycle test. `AppModule` has no `dependsOn` field, and module dependencies are checked by `.dependency-cruiser.cjs` from each `module.yaml`.

## Key elements
- **`titleRules` / `bodyRules`**: Zod `strictObject` stubs with one optional string field each. They are used as `fieldRules` in translatable fixtures.
- **`registerModules`**: calls `subscribe` once on every module that has one. A module with no `subscribe` is skipped without throwing.
- **`resolveTranslatables`**: builds one lookup keyed by `entityType`, or `{}` if no module declares any. It throws, with the quoted key in the message, when two modules declare the same `entityType`.
- **`resolvePersonalDataSections`**: builds one flat array in module declaration order. `'none'` contributes nothing. A module's multiple sections are all collected.
- **`resolvePersonalDataMinimisers`**: returns only the `minimise` hooks that are declared, in order. Sections and modules without one are skipped.
- **`resolvePublicEvents`**: builds one lookup keyed by domain event name, or `{}` if none. It throws on a duplicate event name.
- **`resolveSitemapSources`**: builds one lookup keyed by source name, or `{}` if none. It throws on a duplicate. It also rejects names that are not lowercase letters, using `it.each` over `'blog-posts'`, `'Notes'`, `'notes2'`, `''` and a 33-character name. The error message matches `/lowercase letters/`.
- **`resolveStaffReadPurposes`**: merges module declarations into one lookup keyed by audit action. The visible tests build the keys from `coreAuditActions`.
- The file also imports `resolveLanguageNeutralReads` and `resolveFigures`. Their tests are not visible in the shown portion.

## Relationships
- **`src/kernel/registry.ts`**: the code under test. The file imports `registerModules`, the `resolve*` functions and the `AppModule` type from it through the `@kernel/registry` alias.
- **`src/infrastructure/observability/audit.ts`**: supplies `coreAuditActions`. The `resolveStaffReadPurposes` tests use `SECURITY_FORBIDDEN` and `SECURITY_UNAUTHORIZED` as lookup keys.

## Notes
- Every `AppModule` fixture includes `personalData` (`'none'` or an array of sections).
- Duplicate-key tests assert `toThrow` with a regex on the quoted key. The behavior is "refuse to boot", not "last one wins".
- These tests check only flattening and collisions. A comment says whether translatable entries name real collections and fields is covered by `tests/cross-cutting/translatable-targets.test.ts`. It also says whether public-event projections match real domain events is covered by a webhook producers test on a tier that has webhooks.
- A doc comment for `resolvePublicEvents` sits above the `resolvePersonalDataMinimisers` block, so the two comments are out of order.
