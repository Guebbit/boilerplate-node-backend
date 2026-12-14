---
source: tests/unit/scripts/audit/shallow-candidates.test.ts
source_sha256: a91317dd34b2149655d7ba686bcdbd335f705d64cd8dac034e02f9dafa209cc1
context_sha256: a3a4d3d5765914fcb5107142d8357165272454da1d94ad0db90eef6a00e25779
generated_at: 2026-12-14T09:19:35.493437+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/audit/shallow-candidates.test.ts

## Purpose
Unit tests for `findShallowCandidates`, the analysis behind the `code-shape` audit. Each case builds a tiny in-memory TypeScript program, so the expected counts can be verified by eye. The tests pin down which functions and files get flagged as shallow, and which are deliberately left out.

## Key elements
- `ROOT` (`/repo`): the virtual repo root that all in-memory files live under.
- `analyse(files, scope = ['src'])`: the test harness. It maps repo-relative paths to source text and builds a custom `ts.CompilerHost` with `noLib: true`, ESNext modules and Bundler resolution. Source files are created with parent pointers set, because the analysis walks up the tree. It then calls `ts.createProgram` and returns `findShallowCandidates(program, ROOT, scope)` as a `ShallowReport`.
- `namesOf(entries)`: maps a candidate list to names, or to file paths for file entries.
- `describe('smallAndRare')`: a function is listed when its body is at most three lines and it has one or two users.
  - The entry reports `name`, `file`, `line`, `bodyLines`, `references` and `referencedFrom`.
  - A renamed import counts as a use of the same function.
  - Functions with more than two users, unused functions (left to knip), and bodies longer than three lines are excluded.
  - A test file counts as a user but is never itself listed.
  - Functions inside a module's own `tests` folder are never listed.
- `describe('passThroughs')`: a body that only forwards its own parameters is listed, with `forwardsTo` naming the callee (e.g. `repo.find`, `Math.max`). Partial application, reordering, and multi-statement block bodies are not pass-throughs.
- `describe('optionalNeverPassed')`: lists an optional or defaulted parameter that no call site supplies. A function is excluded once any caller passes the parameter, or when the function is also passed as a callback.
- `describe('lazyFiles')`: lists a file with at most two exports and one importer, in the form `{ file, exports, importedBy, published }`. Files with more than two exports are excluded, as are files the module layout asks for (`routes.ts`, `controllers/*`, `module.ts`).
- `describe('published')`: checks the `published` flag.
  - A module barrel's re-exports, including through an intermediate `index`, mark entries as published.
  - A named re-export publishes only that name, not the whole file.
  - Aliased re-exports resolve back to the source name.
  - A file is published as a whole when it is also re-exported with `export *`.

## Relationships
- Tests `findShallowCandidates` and the `ShallowReport` type from `scripts/audit/code-shape/scripts/shallow-candidates.ts`, which is imported by relative path. The suite is its only visible consumer here.

## Notes
- `describe`, `it` and `expect` are used without being imported, so they come from a global test runner configuration.
- The thresholds encoded in the tests are at most three body lines, at most two references for `smallAndRare`, and at most two exports for `lazyFiles`.
