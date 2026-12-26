---
source: scripts/contracts/generate-redirect-query.ts
source_sha256: 7f4bf134aac3ed4df2479053d3d916e23a52aace935f17ee48720e4a08d680bb
context_sha256: 65f90d0859b4ec61118266fd6e9a2ccb1da4918f134ca853204e7aee5adf5b04
generated_at: 2026-12-24T23:30:59.522956+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/generate-redirect-query.ts

## Purpose
A CLI generator that reads `openapi.yaml` and emits a TypeScript file containing the closed sets of values a redirect may put in its query string. Every `302` response declaring `x-redirect-query` (a map of parameter name to an enum schema) becomes an entry. The motivating case is the OAuth callback's `?error=` codes, since the redirect is the only place a client learns why the round trip failed.

## Key elements
- `RedirectQuery` (type): shape of a response's `x-redirect-query`, mapping parameter name to `{ enum?: string[] }`.
- `INPUT`: absolute path to the bundled root contract, `<REPO_ROOT>/openapi.yaml`.
- `OUTPUT`: absolute path from the required `--out` argument.
- `enums`: accumulator of operation id → parameter name → allowed values.
- `collectEnums(operation)`: walks an operation's responses, reads the vendor key `x-redirect-query` (cast, since the OpenAPI types don't declare it), and records each parameter's enum. It skips entries with no `operationId` or no `enum`.
- Module body: parses the spec, runs `collectEnums` over every operation, builds the output text, and calls `writeOrCheck`.
- Output: a "do not edit" header plus `export const REDIRECT_QUERY_ENUMS = {...} as const;`, JSON-serialized with 4-space indent.

## Relationships
- `scripts/cli.ts`: supplies `requiredPath('out', REPO_ROOT)` to resolve `--out`.
- `scripts/modules-on-disk.ts`: supplies `REPO_ROOT`, used to locate `openapi.yaml` and to resolve the output path.
- `scripts/contracts/openapi-document.ts`: supplies `parseOpenApi`, `operationsOf` and the `Operation` type for reading the spec.
- `scripts/contracts/generated-file.ts`: supplies `writeOrCheck`, which writes the file or, under `--check`, compares it with disk.

## Notes
- The enum list is written inline in the spec fragment rather than as a component schema. The bundler inlines a `$ref` under an `x-` key and prunes the component, so a `$ref` would not survive.
- The script runs on import (top-level side effects), so it works only as an entry point.
- Usage: `tsx scripts/contracts/generate-redirect-query.ts --out <path> [--check]`. `--check` writes nothing and exits 1 on a mismatch.
- The generated file is written beside the backend's other generated contract files under `api.generated/`. The frontend's route-table generator writes the same table into its own routes file.
- The header says to regenerate with `npm run gen:api`.
- If the same operation id and parameter appear in more than one response, the later one overwrites the earlier.
