---
source: tests/unit/scripts/contracts/us-english-names-rule.test.ts
source_sha256: e308393b522e89d935551263b5552a54f44814a6cd68dbfec4f2f58cd42db311
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T14:09:51.420221+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/contracts/us-english-names-rule.test.ts

## Purpose
Tests the `names-in-us-english-*` Spectral rules. These rules reject British spellings in machine-read names: operationIds, schema names, properties, enum values, error-code keys, channels and messages. Free-form prose such as descriptions and summaries is not checked. The tests run the real local Spectral CLI against small scratch YAML documents and assert which rules fire.

## Key elements
- `run`: `execFile` wrapped with `promisify`, so the CLI runs without blocking the event loop.
- `scratch` and the `afterEach` hook: track the temp folders each case creates and delete them afterwards.
- `ROOT` / `SPECTRAL`: the repo root, and the local `spectral` binary, the same one the `lint:*` scripts use.
- `spellingFindings(ruleset, document)`: writes the YAML to a temp folder and runs `spectral lint --format json` with a ruleset from `shared/contracts`. It returns `"code path"` strings for findings whose code starts with `names-in-us-english`.
  - It ignores the exit code. A non-zero exit still carries `stdout`, which is used.
  - If the output starts with `[]`, it parses just `[]`, because the CLI appends a plain-text summary line after an empty result.
- `openapi(names)`: builds an OpenAPI 3.1 fragment from the given `operationId`, schema name, property name, enum value and `x-error-codes` key. Its prose (the `summary` and the error `description`) contains "cancelled" or "cancelled thing".
- Test suites:
  - **OpenAPI**, using `spectral.modules.yaml`:
    - British names in every position produce exactly these five rules: `enum-values`, `error-codes`, `operation-ids`, `properties`, `schema-names`. The British prose in the fragment does not trigger anything.
    - US spellings, plus `promisedAt`, produce no findings.
  - **AsyncAPI**, using `spectral.asyncapi.names.yaml`:
    - British names in a channel, a message and a schema trigger the `channels`, `messages` and `schemas` rules.
    - US spellings produce no findings.

## Relationships
No graph neighbors. The file is self-contained and does not import other project modules. It passes ruleset file names under `shared/contracts` to the Spectral CLI at runtime.

## Notes
- The tests spawn the Spectral CLI, which the file's comment says takes about a second to start. Each case is therefore slower than a typical unit test.
- Only findings with the `names-in-us-english` prefix are considered. Other findings on the scratch documents are ignored.
- The `promisedAt` case checks that a stem merely ending in "is"-like letters is not flagged.
- The AsyncAPI refusal test uses `arrayContaining`, so extra `names-in-us-english-*` findings would not fail it. The OpenAPI refusal test compares the exact sorted list.
