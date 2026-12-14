---
source: scripts/contracts/generated-file.ts
source_sha256: 0cbe46a0bb13875dae7955225df363add9f4a13aae2a741a534e0488630a24e2
context_sha256: 33391955c72df460df167e3789edc973765e187a97b30aad0b21cfc3a3da5e97
generated_at: 2026-12-14T07:12:26.098064+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/generated-file.ts

## Purpose
Provides the shared "write-or-verify" tail that every contract generator ends with. A generator hands over the expected file text; this module either writes it to disk or, under `--check`, verifies the on-disk copy matches. The header notes it is a shared script, byte-identical in both repos of the pair.

## Key elements
- `writeOrCheck(output, text, label, fixCommand = 'npm run gen:api')`: the only export.
  - Without `--check`: creates the parent directory recursively, writes `text` as UTF-8, and logs `✓ Generated <output>`.
  - With `--check`: if the file exists and equals `text`, logs that it is current with `label`. Otherwise it logs an error naming `fixCommand` and telling the user to commit the result, then sets `process.exitCode = 1`. It writes nothing.
  - Parameters: `output` is the absolute path, `text` is the full expected contents, `label` names the source of generation (e.g. `openapi.yaml`), and `fixCommand` is the regenerate command shown on failure.

## Relationships
- Imports `hasFlag` from `scripts/cli.ts` to detect the `--check` flag.
- The contract generator and bundle scripts in `scripts/contracts/` (such as `generate-error-codes.ts`, `generate-asyncapi-types.ts`, `generate-upload-types.ts`, `authorization-bundle.ts`, `personas-bundle.ts`) are its neighbors in the dependency graph. They are the generators this tail is shared by, and `scripts/docs/generate-module-registry.ts` is a neighbor as well.

## Notes
- Failure sets `process.exitCode` rather than calling `process.exit`, so the error message flushes before the process ends.
- `mkdirSync` is needed because `regenerate` writes some of these files before orval creates `api.generated/`.
- The default `fixCommand` is `npm run gen:api`. Generators with a different regenerate command should pass their own.
