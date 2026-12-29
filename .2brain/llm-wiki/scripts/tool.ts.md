---
source: scripts/tool.ts
source_sha256: 8777c840f00636b78a2ea9001c5fd1d313aa57c376b0795cdabbcf8154aa7647
context_sha256: bb29e7576391874db2f3cec6112e22dc7bb5ed135dcad6a9aa66f6bd47d49c07
generated_at: 2026-12-29T05:10:08.320375+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/tool.ts

## Purpose
The single runner for one-file operator scripts, invoked as `npm run tool -- <name> [args]` (e.g. `npm run tool -- config:check`). It maps a tool name to a script file, strips its own name from `process.argv`, and imports the script, which does its work on import. With no name it lists the available tools. With an unknown name it prints the same list and exits 1.

## Key elements
- `TOOLS`: a `ReadonlyMap` from tool name to file path relative to the repo root. The current entries are `reencrypt`, `config:check`, `db:cache:clear` and `scenario:tls`. The names are the old `npm run` names.
- `root`: the repository root, resolved as one level above `__dirname`.
- `summary(file)`: returns the first prose line of a file's leading `/** … */` docblock, skipping blank lines and a `@module` tag. It returns `''` if there is no docblock.
- `listing()`: builds one line per tool as `name` (padded to 28 characters) followed by its summary. It leaves out tools whose file doesn't exist in this build.
- Top-level dispatch, which runs on import and exports nothing:
  - No name: print the tool list.
  - Unknown name, or a file that is missing on disk: print an error with the list, then exit 1.
  - A second `--` right after the name: print an error and exit 1.
  - Otherwise: `process.argv.splice(2, 1)`, then `import()` the tool. An import failure is logged and exits 1.

## Relationships
- `tests/unit/scripts/tool.test.ts` is the unit test for this runner.
- `tests/unit/scripts/mutation/ci/waves.test.ts` and `src/infrastructure/observability/metrics-registry.ts` are graph neighbors. Nothing in this file imports or references them.
- The code comments point to `scripts/cli.ts` (`parseArgs`), which the tools use to read their flags from `process.argv`. The header also cites `docs/reference/package-scripts.md#tools`.
- The tools it dispatches to are `scripts/ops/reencrypt.ts`, `scripts/ops/check-config.ts`, `scripts/db/cache-clear.ts` and `scenarios/tools/generate-webhook-sink-tls.ts`.

## Notes
- Tools must do their work at import time and read their own arguments from `process.argv`. Removing the tool's name from `argv` makes the tool see the same arguments as when it had its own `npm run` entry.
- `scenarios/` is not shipped in the image, so `scenario:tls` is hidden from the list when its file is absent. It also gets the "Unknown tool" error if you run it there.
- npm strips only the first `--`. A second `--` would make `parseArgs` treat later flags as positionals, so `reencrypt -- --dry-run` would run for real. The runner refuses it instead.
- The tool's own `import()` rejections are caught here. Errors thrown synchronously during the import are also surfaced through that rejection.
