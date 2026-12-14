---
source: tests/unit/scripts/contracts/no-nullable-rule.test.ts
source_sha256: 4ea73e357be236319df54b284a4bed30641a254824dcef11f58f1e892775a8a1
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T09:22:24.676861+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/contracts/no-nullable-rule.test.ts

## Purpose

Unit test for the `no-nullable-keyword` Spectral rule. OpenAPI 3.1 silently ignores a stray `nullable: true`, so this lint rule is the only thing that turns that mistake into a failure. The test runs the real Spectral CLI against small generated OpenAPI fragments and checks which paths the rule flags.

## Key elements

- `run`: `execFile` wrapped with `promisify`, so the CLI (which takes about a second to start) doesn't block the event loop.
- `scratch` and the `afterEach` hook: track the temp folders created by each case and remove them afterwards.
- `RULESET`: path to `shared/contracts/spectral.modules.yaml`, the ruleset used to lint every module fragment. It extends the bundle's ruleset.
- `SPECTRAL`: path to the locally installed Spectral binary, the same one `npm run lint:openapi:modules` runs.
- `nullableFindings(properties)`: helper that does the following:
  - Writes a minimal OpenAPI 3.1.0 document to a temp file. Its single schema `A` has the given YAML `properties` (indented 8 spaces).
  - Runs `spectral lint --format json` on that file.
  - Returns the dotted JSON paths of findings whose `code` is `no-nullable-keyword`.
- Test cases:
  - `nullable: true` and `nullable: false` are both flagged, at `components.schemas.A.properties.x.nullable` and `...y.nullable`.
  - The 3.1 spellings produce no findings: `type: [string, 'null']` and `oneOf` with `{ type: 'null' }`. A property merely named `nullable` is also accepted.

## Relationships

No graph neighbors. The test is self-contained and imports only Node built-ins. At runtime it relies on a ruleset file and a Spectral binary, both located by relative path from `__dirname`.

## Notes

- Spectral exits non-zero when it reports error-severity findings. The helper therefore catches the rejection and reads `stdout` from it, ignoring the exit code. Unrelated findings on the scratch document can also fail the run.
- The tests run the real CLI as a subprocess, so they are slower than pure unit tests. `RULESET` and `SPECTRAL` are resolved four directories up from the test file.
- `describe`, `it`, `expect` and `afterEach` are used as globals, with no imports.
