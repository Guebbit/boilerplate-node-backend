---
source: scripts/contracts/generate-redirect-query.ts
source_sha256: 7f4bf134aac3ed4df2479053d3d916e23a52aace935f17ee48720e4a08d680bb
context_sha256: 65f90d0859b4ec61118266fd6e9a2ccb1da4918f134ca853204e7aee5adf5b04
generated_at: 2026-12-14T07:11:34.873302+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/generate-redirect-query.ts

## Purpose
A `tsx` script that reads `openapi.yaml` and generates a TypeScript file listing the closed sets of values a redirect puts in its query string. Every `302` response that declares the vendor key `x-redirect-query` (parameter name to an enum schema) contributes a row, keyed by operation id then parameter. The motivating case is the OAuth callback's `?error=` codes, since the redirect is the only place a client learns why the round trip failed.

## Key elements
- `RedirectQuery` (type): shape of a response's `x-redirect-query`, a record of parameter name to `{ enum?: string[] }`.
- `INPUT`: absolute path to `openapi.yaml` at the repo root.
- `OUTPUT`: absolute path from the required `--out` argument, resolved against `REPO_ROOT`.
- `enums`: accumulator of operation id, then parameter name, then the allowed values.
- `collectEnums(operation)`: walks an operation's responses and reads `x-redirect-query` (cast, since the OpenAPI types don't declare it). It records each parameter that has an `enum`, and only when the operation has an `operationId`.
- Top-level flow: parse the spec, run `collectEnums` over every operation, build the output text, and call `writeOrCheck`.
- Generated output: a "DO NOT EDIT" header plus `export const REDIRECT_QUERY_ENUMS = {...} as const;`, with the JSON indented by 4 spaces.

## Relationships
- `scripts/cli.ts`: provides `requiredPath`, which resolves the `--out` argument.
- `scripts/modules-on-disk.ts`: provides `REPO_ROOT`, used to locate the input spec and to resolve the output path.
- `scripts/contracts/openapi-document.ts`: provides `parseOpenApi`, `operationsOf` and the `Operation` type for reading the spec.
- `scripts/contracts/generated-file.ts`: provides `writeOrCheck`, which writes the file, or under `--check` compares it with disk and exits 1 on a mismatch without writing.

## Notes
- Usage: `tsx scripts/contracts/generate-redirect-query.ts --out <path> [--check]`.
- The enum is written inline in the fragment rather than as a component schema. The bundler inlines a `$ref` under an `x-` key and prunes the component, so a `$ref` would not survive.
- The generated header names `npm run gen:api` as the regeneration command.
- The file is written to the backend's `api.generated/` directory. The frontend's route-table generator writes the same table into its own routes file.
- The script does its work at import time (module top level) and exports nothing.
