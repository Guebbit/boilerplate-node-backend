---
source: scripts/contracts/generate-redirect-query.ts
generated_at: 2026-12-19T06:03:23.554802+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/generate-redirect-query.ts

## Purpose
A `tsx` script that reads `openapi.yaml` and generates a TypeScript file listing the closed sets of values a redirect can put in its query string. Each `302` response that declares the vendor key `x-redirect-query` (a map of parameter name to an enum schema) contributes a row. The motivating case is the OAuth callback's `?error=` codes, because the redirect the browser follows is the only place a client learns why the round trip failed.

## Key elements
- `RedirectQuery` (type): the shape of a response's `x-redirect-query`, which maps a parameter name to `{ enum?: string[] }`.
- `INPUT`: the absolute path of `openapi.yaml` at the repo root.
- `OUTPUT`: the absolute path to write, taken from the required `--out` argument.
- `enums`: an accumulator keyed by operation id, then parameter name, holding the allowed values.
- `collectEnums(operation)`: goes through an operation's responses and records each `x-redirect-query` parameter that has an `enum`. It skips operations with no `operationId`.
- `output`: the generated file text. It has a "DO NOT EDIT" header and exports `REDIRECT_QUERY_ENUMS`, the `enums` object serialized as JSON with 4-space indent and `as const`.
- The script runs at module top level. It parses the spec, collects enums for every operation, then calls `writeOrCheck`.

Usage: `tsx scripts/contracts/generate-redirect-query.ts --out <path> [--check]`

## Relationships
- `scripts/cli.ts`: supplies `requiredPath('out', REPO_ROOT)`, which resolves the `--out` argument.
- `scripts/modules-on-disk.ts`: supplies `REPO_ROOT`, which the script uses to build the `openapi.yaml` input path and to resolve the output path.
- `scripts/contracts/openapi-document.ts`: supplies `parseOpenApi`, `operationsOf` and the `Operation` type, used to walk the spec's operations.
- `scripts/contracts/generated-file.ts`: supplies `writeOrCheck`, which writes the file. Under `--check` it writes nothing and exits 1 on a mismatch.

## Notes
- The enum values are written inline in the spec fragment, not as a component schema. The bundler inlines a `$ref` under an `x-` key and prunes the component, so a `$ref` would not survive.
- `x-redirect-query` is not in the OpenAPI types, so the script casts each response to read it.
- Only parameters that have an `enum` on an operation with an `operationId` are emitted. Later duplicates of the same operation and parameter overwrite earlier ones.
- The output goes beside the backend's other generated contract files under `api.generated/`. The frontend's route-table generator writes the same table into its own routes file.
- The generated header says to regenerate with `npm run gen:api`.
