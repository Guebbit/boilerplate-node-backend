---
source: tests/unit/scripts/contracts/error-responses-have-a-body-rule.test.ts
source_sha256: 6a44546f5e77357dfdd1a4906c510c540d9b7b4d74b98610da374df4c8dbf5ff
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T14:07:12.572550+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/contracts/error-responses-have-a-body-rule.test.ts

## Purpose
Tests the `error-responses-have-a-body` Spectral rule from the bundle's ruleset. The existing problem-JSON rule selects `.content`, so an error response that declares no body at all slips past it. This rule closes that gap, and the test verifies it does.

## Key elements
- `run`: `execFile` wrapped with `promisify`, so the Spectral CLI (about a second to start) doesn't block the event loop.
- `scratch` and the `afterEach` hook: track the temp folders created per case and delete them after each test.
- `RULESET`: path to the bundle's `spectral.yaml` ruleset under `shared/contracts`, which holds the rule.
- `SPECTRAL`: path to the locally installed Spectral binary, the same one `npm run lint:openapi` uses.
- `bodylessFindings(responses)`: writes a minimal OpenAPI 3.1 document to a temp dir. The document has a `Bare` component response with no content and a `GET /x` operation whose `responses` come from the argument. It runs `spectral lint --format json` and returns the JSON paths (dot-joined) of findings whose code is `error-responses-have-a-body`.
- Test cases:
  - An inline `500` with no content, and a `404` that `$ref`s the contentless `Bare` component, are both flagged. The expected paths are `components.responses.Bare` and `paths./x.get.responses.500`.
  - A `503` marked `x-not-problem: true`, a `422` with an `application/problem+json` body, and a `200` produce no findings.

## Relationships
No graph neighbors. It interacts with the outside only through the filesystem and a subprocess: it reads the ruleset and runs the Spectral binary.

## Notes
- The CLI's exit code is ignored. Spectral exits non-zero on error-severity findings, and other findings on the scratch document may cause that. The `.catch` takes `stdout` from the rejection, so output is parsed either way.
- Spectral lints the resolved document, so a `$ref` to a bodiless component is reported at the component's path (`components.responses.Bare`), not at the referencing response.
- The test needs the project's dependencies installed, because it invokes the real Spectral binary rather than mocking it.
- Test results are compared after `toSorted()`, so finding order doesn't matter.
