---
source: tests/unit/scripts/contracts/date-fields-have-format-rule.test.ts
source_sha256: d324390cab5bcb8dcc5ca87525c58df32f826f31300a3f408dac43f3b11589f7
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T14:07:01.464736+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/contracts/date-fields-have-format-rule.test.ts

## Purpose
Tests the `date-fields-have-format` Spectral rule, which flags properties named `*At` or `*Date` that are bare strings with no date format. Without the lint, such fields look like free text to clients and validators, so this rule is the only thing that turns the omission into a failure. The test runs the real Spectral CLI against small generated OpenAPI fragments.

## Key elements
- `run`: promisified `execFile`, so the CLI (about a second to start) doesn't block the event loop.
- `scratch` and the `afterEach` hook: track temp folders created per case and remove them after each test.
- `RULESET`: path to `shared/contracts/spectral.yaml`, the ruleset used to lint the bundled `openapi.yaml`.
- `SPECTRAL`: path to the locally installed Spectral binary, the same one `npm run lint:openapi` uses.
- `dateFindings(properties)`:
  - Writes a minimal OpenAPI 3.1 document to a temp dir. It has schema `A` with the given `properties` YAML (8-space indented) and a helper schema `B` (`string`, `date-time`).
  - Runs `spectral lint --format json` on it.
  - Returns the dotted JSON paths of findings whose `code` is `date-fields-have-format`.
- Test cases:
  - Flags a bare `string` named `fooAt`.
  - Accepts `format: date` and `format: date-time` (via `it.each`).
  - Flags a non-date format such as `email`.
  - Flags a nullable string (`[string, 'null']`) with no format.
  - Accepts a string next to an `allOf` containing a `$ref`, since the referenced schema owns the format.

## Relationships
No graph neighbors. It reaches the ruleset and the Spectral binary by relative path rather than import.

## Notes
- The CLI exits non-zero when it reports error-severity findings. The helper catches the rejection and reads `stdout` from it, and never checks the exit code, because unrelated findings on the scratch document could also fail the run.
- Only findings with code `date-fields-have-format` are compared, so other rules' output is ignored.
- The tests need the Spectral binary installed locally, since they shell out to it.
