---
source: scripts/contracts/generated-file.ts
source_sha256: 0cbe46a0bb13875dae7955225df363add9f4a13aae2a741a534e0488630a24e2
context_sha256: 634c4fa89bb4ba4a81001f3943a2838e3a4a9b56c5e8ce603c93c3a26531376a
generated_at: 2026-12-14T10:01:58.463249+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/generated-file.ts

## Purpose
Shared helper that provides the "write-or-verify" step every contract generator ends with. In normal mode it writes the generated file to disk; under `--check` it compares the expected text with what is on disk and fails if they differ. The header states it is a shared script, byte-identical in both repos of the pair.

## Key elements
- `writeOrCheck(output, text, label, fixCommand = 'npm run gen:api')`: the only export.
  - `output`: absolute path of the generated file.
  - `text`: the file's full expected contents.
  - `label`: what the file is generated from, used in messages (e.g. `openapi.yaml`).
  - `fixCommand`: the command named in the failure message.
  - Without `--check`: creates the parent directory recursively, writes the file as UTF-8, and logs `✓ Generated <output>`.
  - With `--check`: writes nothing. If the file exists and matches exactly, it logs `✓ <output> is current with <label>`. Otherwise it prints an error telling the user to run `fixCommand` and commit the result, and sets `process.exitCode = 1`.

## Relationships
- Imports `hasFlag` from `scripts/cli.ts` to detect the `--check` flag.
- The other graph neighbors are the files that end in a write-or-verify step and so are its consumers: `scripts/contracts/alert-rules-bundle.ts`, `authorization-bundle.ts`, `authorization-roles-bundle.ts`, `cookies-bundle.ts`, `frontend-links-bundle.ts`, `personas-bundle.ts`, `generate-asyncapi-types.ts`, `generate-error-codes.ts`, `generate-permission-vocabulary.ts`, `generate-redirect-query.ts`, `generate-request-content-types.ts`, `generate-shared-rule-schemas.ts`, `generate-upload-types.ts`, and `scripts/docs/generate-module-registry.ts`.
- The dependency graph links these files to this one, but their call sites are not visible here.

## Notes
- Failure is signalled through `process.exitCode` instead of `process.exit`, so the console message flushes.
- The `mkdirSync` call exists because `regenerate` writes some of these files before orval creates `api.generated/`.
- The comparison is exact string equality, so any difference in whitespace or line endings counts as a mismatch.
- A missing file is treated the same as a stale one under `--check`.
