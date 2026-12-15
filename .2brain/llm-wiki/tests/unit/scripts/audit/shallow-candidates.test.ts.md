---
source: tests/unit/scripts/audit/shallow-candidates.test.ts
source_sha256: a91317dd34b2149655d7ba686bcdbd335f705d64cd8dac034e02f9dafa209cc1
context_sha256: a3a4d3d5765914fcb5107142d8357165272454da1d94ad0db90eef6a00e25779
generated_at: 2026-12-14T14:04:51.293149+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/audit/shallow-candidates.test.ts

## Purpose
Unit tests for `findShallowCandidates`, the analysis behind the `code-shape` audit. Each case builds a tiny in-memory TypeScript program, so the expected counts can be verified by eye.

## Key elements
- `ROOT` (`/repo`): the virtual repo root for all in-memory files.
- `analyse(files, scope = ['src'])`: builds a `ts.CompilerHost` over a map of repo-relative path to source text, creates a program, and returns `findShallowCandidates(program, ROOT, scope)`.
  - Uses `noLib: true`, ESNext modules and Bundler resolution.
  - Source files are created with parent pointers set, because the analysis walks up the tree.
- `namesOf(entries)`: maps a candidate list to names, or to file paths for file entries.
- Test groups, one per report section:
  - `smallAndRare`:
    - Lists short functions with few users, and records the line, body line count, reference count and `referencedFrom`.
    - Counts renamed imports as uses of the same function.
    - Excludes functions with more than two users, with no users (dead code is knip's job), or with a body over three lines.
    - Counts tests as users without listing anything in them.
    - Never lists functions inside a module's own `tests` folder.
  - `passThroughs`:
    - Reports the callee in `forwardsTo`, e.g. `repo.find` or `Math.max`.
    - Excludes partial applications, reorderings and multi-statement block bodies.
  - `optionalNeverPassed`:
    - Lists optional parameters that no call site supplies.
    - Excludes them once any caller passes the parameter, or when the function is also passed as a callback.
  - `lazyFiles`:
    - Lists files with one export and one importer, with fields `file`, `exports`, `importedBy` and `published`.
    - Excludes files with more than two exports and the files the module layout asks for, such as `routes.ts`, `controllers/*` and `module.ts`.
  - `published`:
    - Marks what a module barrel re-exports, including through an intermediate index.
    - Treats a named re-export as publishing only that name.
    - Follows aliases back to the source name.
    - Publishes the whole file when it is also re-exported with `export *`.

## Relationships
Imports `findShallowCandidates` and the `ShallowReport` type from `scripts/audit/code-shape/scripts/shallow-candidates.ts`, and tests it only through the TypeScript compiler API.

## Notes
- Tests use `describe`/`it`/`expect` without importing them, so they rely on the test runner's globals.
- The `published` tests build `src/modules/<name>/index.ts` barrels, so they depend on that module layout.
