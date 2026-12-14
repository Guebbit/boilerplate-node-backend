---
source: tests/unit/scripts/scaffold/apply.test.ts
source_sha256: 2367d087cf7ea2f0bedf3aa39666c47a02782ea9c886749f255964a335ff3028
context_sha256: 9b60aa2b92dbff7da7082803db35540d070626a02e44881233d61c890a670fd7
generated_at: 2026-12-14T09:31:33.433280+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/scaffold/apply.test.ts

## Purpose
Unit tests for `applyScaffold` and `refusalsFor` from the scaffold script. They run against a temporary scratch root and check what lands on disk, that a duplicate scaffold is refused, and that refusals are reported. Prettier is stubbed out. The real formatter and the repo's own checks over a generated module are covered by `npm run measure:scaffold`, which is too slow for a unit suite.

## Key elements
- `COPIED` – `.prettierrc` and `.prettierignore`, copied from the real repo into each scratch root because the formatter reads them.
- `OPTIONS` – a baseline `ScaffoldOptions`: name `scaffold-probe`, tier `core`, `audit: true`, `regenerate: false`.
- `identity` – a `FormatText` stub that returns content unchanged, since Prettier can't load under Jest.
- `beforeEach` / `afterEach` – create a temp dir (`scaffold-test-*`) and remove it afterwards. The setup seeds, inside the scratch root only:
  - a shared locale dictionary that labels `name` only.
  - an existing module's contract fragment that defines a `Taken` schema.
- `describe('applyScaffold')`:
  - Every planned file exists, and `authorization-roles.yaml` has the expected content.
  - A field (`notes`) that no on-disk dictionary labels gets labeled in the first module's locale file. A second scaffold (`second-probe`, entity `Second`) gets an empty `attributes` object, because the first module already labels it.
  - A second scaffold of the same name rejects with `/already exists/`.
- `describe('refusalsFor')`:
  - Name `takens` produces a refusal mentioning `Taken` and `--entity`.
  - A fresh name returns `[]`.

## Relationships
- `scripts/scaffold/apply.ts` – the code under test (`applyScaffold`, `refusalsFor`).
- `scripts/scaffold/plan.ts` – `planModule` builds the plan passed to `refusalsFor`. `applyScaffold` returns a plan whose `files` the test iterates.
- `scripts/scaffold/options.ts` – supplies the `ScaffoldOptions` type for `OPTIONS`.
- `scripts/scaffold/format-text.ts` – supplies the `FormatText` type, which the `identity` stub implements.
- `tests/support/paths.ts` – `REPO_ROOT` (imported as `@tests/paths`) locates the Prettier config files to copy.

## Notes
- The third `applyScaffold` test is titled "listing why, and writes nothing more", but it only asserts the rejection message. It does not check that nothing was written.
- The scratch root is fully isolated from the real repo. The seeded `Taken` schema exists only to trigger the name-collision refusal.
