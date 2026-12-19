---
source: scripts/scaffold/options.ts
source_sha256: cca03b8f0783424792767b3785e6c02cc871ddc05c4d2009868d04b5b0550860
context_sha256: 6161ff98cd79349ce268fe84e853fbef091990851bcb8f5d089bdf7a53e6345b
generated_at: 2026-12-19T04:32:56.959561+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/scaffold/options.ts

## Purpose
Parses the scaffolder's command line (`npm run scaffold:module -- <name> [options]`) into a typed option set. It is pure: `argv` goes in, and either options or a refusal comes out. This keeps the CLI's I/O layer a thin shell around it.

## Key elements
- `ScaffoldOptions`: the parsed result. Its fields are `name`, optional `entity`, `tier` (`core` or `shop`, typed as `Exclude<Tier, 'empty'>`), `summary`, `audit` and `regenerate`.
- `USAGE`: the usage text, printed on a refusal.
- `ParseRefusal`: `{ error: string }`, holding a printable reason the arguments can't be used.
- `parseArguments(argv)`: returns `ScaffoldOptions` or a `ParseRefusal`. It checks the following, in order:
  - A module name is present.
  - There are no extra positional arguments.
  - The name passes `isValidModuleName`.
  - `--entity`, if given, passes `isValidEntityName`.
  - `--tier` is `core` or `shop`.
- `isRefusal(result)`: a type guard that returns true when the result has an `error` key.

## Relationships
- Imports `isValidModuleName` and `isValidEntityName` from `names.ts` to validate the name and entity.
- Imports the `Tier` type from `scripts/docs/module-descriptor.ts`.
- `ScaffoldOptions` is the input shape for the rest of the scaffold pipeline. Neighbors such as `plan.ts`, `apply.ts`, `scaffold-module.ts` and the template files sit alongside it in the dependency graph. The visible code doesn't show how each one consumes it.
- Tested in `tests/unit/scripts/scaffold/options.test.ts`. `apply.test.ts`, `plan.test.ts` and `known-until.test.ts` also appear as graph neighbors.

## Notes
- Flags that take values are `--entity`, `--tier` and `--summary`. `valueAfter` returns undefined when the flag is last or the next token starts with `--`. A valueless flag is therefore treated as absent, not as an error.
- Positional detection skips any argument that starts with `--` and the token right after `--entity`, `--tier` or `--summary`. This holds even if that token is itself a flag.
- Defaults:
  - `tier` is `core`.
  - `summary` is the placeholder `TODO: one sentence on what <name> is for.`
  - `audit` and `regenerate` are true unless `--no-audit` or `--no-regenerate` is present.
- `entity` is omitted from the result when not supplied. The usage text says the default is the naive singular of the name, so that default is applied elsewhere.
- The module-name refusal message says digits are refused because a permission key is letters and dots only.
