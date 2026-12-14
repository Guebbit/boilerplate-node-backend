---
source: tests/unit/scripts/contracts/date-fields-have-format-rule.test.ts
source_sha256: d324390cab5bcb8dcc5ca87525c58df32f826f31300a3f408dac43f3b11589f7
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T09:21:33.137953+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/contracts/date-fields-have-format-rule.test.ts

## Purpose
Tests the `date-fields-have-format` Spectral rule, which flags properties named `*At` or `*Date` that are bare strings with no date format. Without the lint, such fields read as free text to clients and validators. The test runs the real Spectral CLI against small generated OpenAPI fragments and checks which paths get flagged.

## Key elements
- `run`: promisified `execFile`, so the CLI's slow startup doesn't block the event loop.
- `scratch` / `afterEach`: track the temp folders each case creates and delete them after each test.
- `RULESET`: path to `shared/contracts/spectral.yaml`, the ruleset used to lint the bundled `openapi.yaml`.
- `SPECTRAL`: path to the locally installed `spectral` binary, the same one `npm run lint:openapi` uses.
- `dateFindings(properties)`:
  - Writes a temp OpenAPI 3.1 document with schema `A`, whose `properties` come from the argument, plus a helper schema `B` (`string`, `date-time`).
  - Runs `spectral lint --format json`.
  - Returns the dotted JSON paths of findings whose `code` is `date-fields-have-format`.
- Test cases:
  - A bare `fooAt: { type: string }` is flagged.
  - `format: date` and `format: date-time` are accepted.
  - A non-date format such as `email` is flagged.
  - A nullable string (`[string, 'null']`) with no format is flagged.
  - A string beside an `allOf` containing a `$ref` is accepted, because the referenced schema owns the format.

## Relationships
No graph neighbors. The file depends only on the Spectral binary and a ruleset file, both located by relative path.

## Notes
- The CLI exits non-zero when it reports error-severity findings. The helper therefore reads `stdout` from the rejected promise and ignores the exit code, since unrelated findings on the scratch document could fail the run.
- Results are filtered to the one rule code, so other rule findings don't affect assertions.
- Each case spawns the CLI as a separate process, so these tests are comparatively slow.
