---
source: tests/unit/scripts/contracts/no-nullable-rule.test.ts
source_sha256: 4ea73e357be236319df54b284a4bed30641a254824dcef11f58f1e892775a8a1
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T14:07:52.719267+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/contracts/no-nullable-rule.test.ts

## Purpose

Tests the `no-nullable-keyword` Spectral rule. OpenAPI 3.1 silently ignores a stray `nullable: true`, so this lint rule is the only thing that turns that mistake into a failure. The test runs the real Spectral CLI against small throwaway OpenAPI documents and checks which findings the rule produces.

## Key elements

- `run` — `promisify(execFile)`, so the CLI (about a second to start) doesn't block the event loop.
- `scratch` / `afterEach` — tracks the temp folders each case creates and removes them after every test.
- `RULESET` — path to the ruleset used for module fragments, which extends the bundle's ruleset.
- `SPECTRAL` — path to the locally installed `spectral` binary, the same one `npm run lint:openapi:modules` runs.
- `nullableFindings(properties)` — helper that:
  - writes a minimal OpenAPI 3.1 document to a temp dir, with schema `A` whose `properties` come from the YAML passed in (indented 8 spaces);
  - runs `spectral lint --format json`;
  - parses stdout and returns the dot-joined JSON paths of findings whose `code` is `no-nullable-keyword`.
- Test cases in `describe('no-nullable-keyword')`:
  - Both `nullable: true` and `nullable: false` are flagged, at `components.schemas.A.properties.x.nullable` and `...y.nullable`.
  - The 3.1 spellings (`type: [string, 'null']`, `oneOf` with `type: 'null'`) produce no findings. A property that is merely named `nullable` is also accepted.

## Relationships

No graph neighbors. The file imports only Node built-ins and uses Jest-style globals (`describe`, `it`, `expect`, `afterEach`). At runtime it depends on the module ruleset and the installed Spectral binary.

## Notes

- Spectral exits non-zero when it reports error-severity findings. The helper therefore catches the rejection and reads `stdout` from the error. It never checks the exit code, because unrelated findings on the minimal scratch document may also fail the run.
- Paths are built relative to `__dirname`, going four levels up to the repo root.
