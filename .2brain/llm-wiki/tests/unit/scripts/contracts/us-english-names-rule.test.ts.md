---
source: tests/unit/scripts/contracts/us-english-names-rule.test.ts
source_sha256: e308393b522e89d935551263b5552a54f44814a6cd68dbfec4f2f58cd42db311
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T09:24:19.983423+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/contracts/us-english-names-rule.test.ts

## Purpose
Tests the `names-in-us-english-*` Spectral rules. These rules refuse British spellings in machine-read names: operationIds, schema names, properties, enum values, error-code keys, channels and messages. Free-text prose is left alone. The test runs the real Spectral CLI against small scratch YAML documents and checks which spelling findings come back.

## Key elements
- `run` — `promisify(execFile)`, so the CLI runs without blocking the event loop.
- `scratch` / `afterEach` — track the temp folders created for each case and remove them after every test.
- `ROOT`, `SPECTRAL` — the repo root and the local Spectral binary, which is the same one the `lint:*` scripts use.
- `spellingFindings(ruleset, document)` — writes the YAML to a temp dir and lints it with `shared/contracts/<ruleset>` using `--format json`. It returns `"code path"` strings for findings whose code starts with `names-in-us-english`.
  - It ignores the exit code and reads `stdout` from the rejection when Spectral exits non-zero.
  - It treats output starting with `[]` as an empty result.
- `openapi(names)` — builds an OpenAPI 3.1 fragment from the given operationId, schema, property, enum value and error code. The fragment also contains prose, such as "The order was cancelled." and "A cancelled thing", that must not be flagged.
- Test suites:
  - **OpenAPI** (`spectral.modules.yaml`):
    - British names (`getCatalogueFacets`, `CancellableThing`, `cancelledAt`, `cancelled`, `ORDER_NOT_CANCELLED`) must trigger exactly `enum-values`, `error-codes`, `operation-ids`, `properties` and `schema-names`.
    - US spellings (`getCatalogFacets`, `CancelableThing`, `promisedAt`, `canceled`, `ORDER_NOT_CANCELED`) must produce no findings. `promisedAt` checks that a stem ending in `-is`-like letters is not a false positive.
  - **AsyncAPI** (`spectral.asyncapi.names.yaml`):
    - A British channel, message and schema must trigger the `channels`, `messages` and `schemas` rules.
    - A US-spelled channel and schema must be clean.

## Relationships
No graph neighbors. The file imports only Node built-ins and no project modules. At runtime it shells out to the Spectral CLI with two rulesets from `shared/contracts`, named by string.

## Notes
- The tests need the local Spectral binary to be installed, and each case spawns a CLI process, which takes about a second to start.
- Only findings whose code starts with `names-in-us-english` are asserted. Other findings on the scratch documents are ignored.
- The AsyncAPI "British" test uses `arrayContaining`, so extra `names-in-us-english` findings would not fail it. The OpenAPI test compares the sorted list exactly.
