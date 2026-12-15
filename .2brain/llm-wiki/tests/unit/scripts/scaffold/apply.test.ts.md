---
source: tests/unit/scripts/scaffold/apply.test.ts
source_sha256: 2367d087cf7ea2f0bedf3aa39666c47a02782ea9c886749f255964a335ff3028
context_sha256: 9b60aa2b92dbff7da7082803db35540d070626a02e44881233d61c890a670fd7
generated_at: 2026-12-14T14:16:52.807334+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/scaffold/apply.test.ts

## Purpose
Unit tests for `applyScaffold` and `refusalsFor`, run against a throwaway scratch root. They check what lands on disk, that a repeated scaffold is refused, and that refusal messages are useful. Prettier is stubbed out; the real formatter plus the repo's checks over a generated module are covered by `npm run measure:scaffold`, which is too slow for a unit suite.

## Key elements
- `COPIED`: `.prettierrc` and `.prettierignore`, copied from the real repo into each scratch root because the formatter reads them.
- `OPTIONS`: a baseline `ScaffoldOptions` (`name: 'scaffold-probe'`, tier `core`, `audit: true`, `regenerate: false`).
- `identity`: a `FormatText` stub that returns content unchanged, because Prettier cannot load under Jest.
- `beforeEach` / `afterEach`: create a temp dir (`scaffold-test-*`) and delete it afterwards. Setup seeds three things in the scratch root:
  - the repo's Prettier config files;
  - a shared locale dictionary that labels only `name`;
  - another module's OpenAPI fragment that defines a `Taken` schema.
- `describe('applyScaffold')` tests:
  - every file in the returned plan is written, including the exact content of the new module's `authorization-roles.yaml`;
  - a field no dictionary on disk labels (`notes`) gets labelled in the new module's locale dictionary, while a second scaffold (`second-probe`) leaves its attributes empty because another module already labels it;
  - scaffolding the same name twice rejects with `/already exists/`.
- `describe('refusalsFor')` tests:
  - a name whose entity schema collides (`takens` → `Taken`) produces a message mentioning `Taken` and `--entity`;
  - a fresh name returns `[]`.

## Relationships
- `scripts/scaffold/apply.ts`: the unit under test (`applyScaffold`, `refusalsFor`).
- `scripts/scaffold/plan.ts`: `planModule` builds the plan passed to `refusalsFor`.
- `scripts/scaffold/options.ts`: supplies the `ScaffoldOptions` type for `OPTIONS`.
- `scripts/scaffold/format-text.ts`: supplies the `FormatText` type that `identity` implements, replacing the real formatter.
- `tests/support/paths.ts` (imported as `@tests/paths`): provides `REPO_ROOT`, the source of the Prettier config files.

## Notes
- All tests use a temp directory, not the real repo.
- Taken-schema detection relies on the OpenAPI fragment seeded in the scratch root's setup.
- The "writes nothing more" claim in the refusal test title is not asserted. The test only checks the rejection message.
