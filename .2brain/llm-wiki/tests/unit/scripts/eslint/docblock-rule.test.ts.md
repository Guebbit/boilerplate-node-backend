---
source: tests/unit/scripts/eslint/docblock-rule.test.ts
source_sha256: 723a6c983173b3f34ad63053afd3a180c0f0433df003ab0b880756cc64f68215
context_sha256: d77041d204eb8b97ac1dd8cedd06475c56150f39d49f1f3541168f88612e0ec0
generated_at: 2026-12-14T09:26:44.961366+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/eslint/docblock-rule.test.ts

## Purpose
Tests the top-level docblock rule in `eslint.config.ts` (`jsdoc/require-jsdoc` plus its `contexts`) against the real flat config. Each case spawns the actual `eslint` binary on a temporary probe file and asserts which lines the rule flags. A real binary is needed because the rule depends on the type-aware parser, which only lints files that the tsconfig includes.

## Key elements
- `ESLINT_BIN`: path to the `eslint` executable, built as `<REPO_ROOT>/node_modules/.bin/eslint` (the installed dependency binary, not a file tracked in this repo).
- `probeDir`: module-level variable holding the current case's probe folder. The folder name is `__docblock-probe-<uuid>` under `tests/unit/scripts/eslint/`, so parallel runs don't collide.
- `undocumentedLines(source)`:
  - Creates the probe folder and writes `probe.ts` with the given source.
  - Runs eslint with `--format json --no-warn-ignored`, with `cwd` set to `REPO_ROOT`.
  - Ignores the exit code, since a finding exits non-zero.
  - Parses the JSON output and returns the line numbers of messages whose `ruleId` is `jsdoc/require-jsdoc`.
  - Rejects if the output can't be parsed.
- `afterEach` hook: removes `probeDir` recursively.
- Test cases (`describe('jsdoc/require-jsdoc contexts')`):
  - Members of an `export default class` are flagged (lines 3 and 6).
  - Abstract methods and abstract properties are flagged, in both named and default abstract classes (lines 3, 4 and 8).
  - A `require(...)` import is exempt, with or without an `as` cast. A declaration that merely wraps one (`Object.freeze(require(...))`) is still flagged (line 3).

## Relationships
- Imports `REPO_ROOT` from `tests/support/paths.ts` (via the `@tests/paths` alias) to locate the eslint binary, the probe folder, and the working directory for the eslint run.

## Notes
- The probe files are written inside the repo tree, not a system temp dir, because the type-aware parser only lints files that the tsconfig includes.
- Each test's source ends up in a real file, so a crash mid-test could leave a `__docblock-probe-*` folder behind. `afterEach` normally removes it.
- Only `jsdoc/require-jsdoc` messages are counted. Other rules' findings on the probe are ignored.
