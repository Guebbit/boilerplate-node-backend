---
source: tests/unit/scripts/eslint/docblock-rule.test.ts
generated_at: 2026-12-14T14:12:04.500349+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/eslint/docblock-rule.test.ts

## Purpose
Tests the top-level docblock rule in `eslint.config.ts` (`jsdoc/require-jsdoc` plus its `contexts`) against the real flat config. It spawns the actual `eslint` binary, because the rule needs the type-aware parser, which only lints files included by the tsconfig. Each case therefore writes a probe file into a folder under this test's directory.

## Key elements
- `ESLINT_BIN`: path to the `eslint` executable, built from `REPO_ROOT` plus `node_modules/.bin/eslint`.
- `probeDir`: module-level variable holding the current case's probe folder. The name is `__docblock-probe-<uuid>`, so parallel runs never collide.
- `undocumentedLines(source)`: writes `source` to `probe.ts` in a fresh probe dir. It runs eslint with `--format json --no-warn-ignored` from `REPO_ROOT`, then returns the line numbers of `jsdoc/require-jsdoc` messages. It ignores the non-zero exit code that a finding causes, and rejects if the JSON output can't be parsed.
- `describe('jsdoc/require-jsdoc contexts')`: an `afterEach` removes `probeDir`. It has three cases:
  - Members of an `export default class` are flagged (lines 3 and 6).
  - Abstract methods and abstract properties are flagged in both named and default abstract classes (lines 3, 4, 8).
  - A `require(...)` import is exempt, with or without an `as` cast, but a declaration that merely wraps one (`Object.freeze(require(...))`) is flagged (line 3).

## Relationships
- Imports `REPO_ROOT` from `@tests/paths` (`tests/support/paths.ts`) to locate the eslint binary, the probe directory, and the working directory for the spawned process.

## Notes
- The tests are slow and integration-style: each case spawns a real eslint process and creates and deletes files inside the repo tree.
- The cleanup in `afterEach` relies on `probeDir` being set by the case that just ran.
