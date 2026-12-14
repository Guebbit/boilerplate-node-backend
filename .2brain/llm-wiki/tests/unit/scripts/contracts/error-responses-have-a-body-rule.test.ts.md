---
source: tests/unit/scripts/contracts/error-responses-have-a-body-rule.test.ts
source_sha256: 6a44546f5e77357dfdd1a4906c510c540d9b7b4d74b98610da374df4c8dbf5ff
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T09:21:43.446631+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/contracts/error-responses-have-a-body-rule.test.ts

## Purpose
Tests the `error-responses-have-a-body` Spectral rule from the bundle's OpenAPI ruleset. The existing problem-JSON rule selects `.content`, so an error response that declares no body at all escapes it. This rule catches that case, and the test checks it by running the real Spectral CLI against small generated specs.

## Key elements
- `run`: `execFile` wrapped with `promisify`, so the CLI doesn't block the event loop.
- `scratch` and the `afterEach` hook: track the temp folders each case creates and remove them after each test.
- `RULESET`: path to `shared/contracts/spectral.yaml`, where the rule lives.
- `SPECTRAL`: path to the locally installed Spectral binary, the same one `npm run lint:openapi` uses.
- `bodylessFindings(responses)`:
  - Writes a minimal OpenAPI 3.1 document to a temp folder. It has a `Bare` component response with no content and a `GET /x` operation whose `responses` come from the argument.
  - Runs `spectral lint --format json` with the ruleset.
  - Returns the dotted JSON paths of findings whose code is `error-responses-have-a-body`.
- Test cases:
  - An inline `500` without content and a `404` that `$ref`s the contentless `Bare` component are both flagged. The expected paths are `components.responses.Bare` and `paths./x.get.responses.500`.
  - A `503` marked `x-not-problem: true`, a `422` with an `application/problem+json` body, and a `200` without a body produce no findings.

## Relationships
No graph neighbors. The test reaches the ruleset and the Spectral binary by filesystem path rather than by import.

## Notes
- A non-zero Spectral exit code is ignored. The `catch` reads `stdout` from the rejected promise, because other findings on the scratch document may make the run fail.
- Spectral lints the resolved document, so a `$ref`'d contentless response is reported at its component path, not at the referencing operation.
- Results are compared via `toSorted()`, so the order of findings doesn't matter.
- The tests spawn a real CLI process (the code comments say it takes about a second to start), so they are slower than typical unit tests.
