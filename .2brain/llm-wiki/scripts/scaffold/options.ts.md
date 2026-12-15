---
source: scripts/scaffold/options.ts
source_sha256: cca03b8f0783424792767b3785e6c02cc871ddc05c4d2009868d04b5b0550860
context_sha256: 60304acfeda4b6cd3ccc292a4228d225de1e17e7654b603f8987f5e415849162
generated_at: 2026-12-14T10:13:30.326502+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/scaffold/options.ts

## Purpose
Parses the module scaffolder's command line (`npm run scaffold:module -- <name> [options]`) into a typed option set. It is pure: `argv` goes in, and either options or a refusal comes out. This keeps the CLI's I/O layer a thin shell around it.

## Key elements
- `ScaffoldOptions`: the parsed result.
  - `name`: the folder name.
  - `entity?`: an explicit record type name.
  - `tier`: `core` or `shop` (`Tier` without `'empty'`).
  - `summary`: the docs-index sentence.
  - `audit`: whether to emit `audit.ts` and record actions.
  - `regenerate`: whether to run `regenerate --no-sync` after writing.
- `USAGE`: the usage text, printed on a refusal.
- `ParseRefusal`: `{ error: string }`, a printable reason.
- `parseArguments(argv)`: returns `ScaffoldOptions | ParseRefusal`.
  - Positional arguments are the non-`--` tokens, excluding values that follow `--entity`, `--tier` or `--summary`.
  - It refuses a missing name, extra positionals, an invalid module name, a non-PascalCase `--entity`, and a `--tier` other than `core` or `shop`.
  - Defaults: tier is `core`; summary is `TODO: one sentence on what <name> is for.`; `audit` and `regenerate` are true unless `--no-audit` or `--no-regenerate` is present.
  - `entity` is omitted from the result when not given.
- `isRefusal(result)`: type guard that checks for an `error` key.
- `valueAfter` (private): returns the token after a flag, or `undefined` if the flag is last or the next token starts with `--`.

## Relationships
- Validates input with `isValidModuleName` and `isValidEntityName` from `names.ts`.
- Takes the `Tier` type from `scripts/docs/module-descriptor.ts`.
- The scaffold modules in the same folder (`plan.ts`, `apply.ts`, `scaffold-module.ts`, and the templates) are graph neighbors. They presumably consume `ScaffoldOptions`, but that is not visible in this file.
- `options.test.ts` covers it.

## Notes
- A flag whose value is missing or starts with `--` is treated as absent, not as an error. For example, `--tier` with no value falls back to `core`.
- Flag values are looked up with `argv.indexOf`, so only the first occurrence of a flag is used.
- A `--summary` value that starts with `--` is not accepted as a value.
- Unknown `--` flags are silently ignored.
- Module names may not contain digits, because a permission key is letters and dots only.
