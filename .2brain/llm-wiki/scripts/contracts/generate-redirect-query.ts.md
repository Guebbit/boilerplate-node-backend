---
source: scripts/contracts/generate-redirect-query.ts
generated_at: 2026-12-14T10:01:00.009676+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/generate-redirect-query.ts

## Purpose
A `tsx` script that reads `openapi.yaml` and generates a TypeScript file of the closed value sets a redirect puts in its query string. Every `302` response that declares `x-redirect-query` (a map of parameter name to an enum schema) contributes entries, keyed by operation id and then parameter name. The motivating case is the OAuth callback's `?error=` codes, since the redirect the browser follows is the only place a client learns why the round trip failed.

## Key elements
- `RedirectQuery` (type): shape of a response's `x-redirect-query`, a record of parameter name to `{ enum?: string[] }`.
- `INPUT`: absolute path to the bundled root contract, `openapi.yaml` under `REPO_ROOT`.
- `OUTPUT`: absolute path to write, taken from the required `--out` argument.
- `enums`: accumulator of operation id to parameter name to enum values.
- `collectEnums(operation)`: walks an operation's responses, reads the vendor key `x-redirect-query` (cast, because the OpenAPI types don't declare it), and records each parameter's enum. It skips entries with no `operationId` or no `enum`.
- Top-level flow: parses the spec, iterates `operationsOf(...)`, builds the `output` string, then calls `writeOrCheck`.
- Generated output: a "DO NOT EDIT" header plus `export const REDIRECT_QUERY_ENUMS = {...} as const;`, serialized with `JSON.stringify` at 4-space indent.

## Relationships
- `scripts/cli.ts`: supplies `requiredPath('out', REPO_ROOT)` to resolve the `--out` argument.
- `scripts/modules-on-disk.ts`: supplies `REPO_ROOT`, used to locate `openapi.yaml` and to resolve `--out`.
- `scripts/contracts/openapi-document.ts`: supplies `parseOpenApi`, `operationsOf` and the `Operation` type for reading the spec.
- `scripts/contracts/generated-file.ts`: supplies `writeOrCheck`, which writes the file or, under `--check`, compares it with the one on disk and exits 1 on a mismatch.

## Notes
- Usage: `tsx scripts/contracts/generate-redirect-query.ts --out <path> [--check]`.
- The enum lists are written inline in the fragment, not as component schemas. The bundler inlines a `$ref` under an `x-` key and prunes the component, so this script can only read inline values.
- The output is written beside the backend's other generated contract files under `api.generated/`. The frontend's route-table generator writes the same table into its own routes file.
- The generated header says to regenerate with `npm run gen:api`.
- The script runs its work at module top level, with no exported functions, so importing it has side effects.
