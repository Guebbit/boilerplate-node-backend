---
source: scripts/tool.ts
source_sha256: c6350ac706d5070fe570055ea753d49a6d8adafaaae6a0d43610a9529bf387e3
context_sha256: bb29e7576391874db2f3cec6112e22dc7bb5ed135dcad6a9aa66f6bd47d49c07
generated_at: 2026-12-29T05:57:10.185690+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/tool.ts

## Purpose
The single runner for one-file operator scripts, invoked as `npm run tool -- <name> [args]` (e.g. `npm run tool -- config:check`). It maps a tool name to a script file, strips its own name from `process.argv`, and imports the script, which does its work on import. With no name it lists the available tools; with an unknown name it prints the same list and exits non-zero.

## Key elements
- `TOOLS` – a `ReadonlyMap` from tool name to repo-relative file path. The entries are `reencrypt`, `config:check`, `access:bootstrap`, `ops:reapply-erasures`, `refresh:breached-passwords`, `db:cache:clear` and `scenario:tls`. The names are the old `npm run` names.
- `root` – the repository root, resolved as one level above `scripts/`.
- `summary(file)` – returns the first prose line of a file's leading `/** … */` docblock, skipping a `@module` tag. It returns an empty string if there is no docblock.
- `listing()` – builds one line per tool: the name padded to 28 characters, then its summary. Tools whose file is missing are left out.
- Top-level dispatch, in this order:
  - No name: prints the tool list.
  - Unknown name, or a file that does not exist: prints an error with the list and exits 1.
  - A second `--` right after the name: prints an error and exits 1.
  - Otherwise: runs `process.argv.splice(2, 1)`, then dynamically `import()`s the tool. An import failure is logged and exits 1.

## Relationships
- `tests/unit/scripts/tool.test.ts` is the unit test for this runner.
- `tests/unit/scripts/mutation/ci/waves.test.ts` is listed as a graph neighbor. The file content shows no direct interaction with it.
- `src/infrastructure/observability/metrics-registry.ts` is listed as a graph neighbor. The file content shows no direct interaction with it.
- The tool scripts are imported dynamically rather than statically: `scripts/ops/*`, `scripts/db/cache-clear.ts`, `src/modules/access/scripts/bootstrap-access.ts`, `src/modules/account/scripts/refresh-breached-passwords.ts` and `scenarios/tools/generate-webhook-sink-tls.ts`.
- Tools read their own flags from `process.argv` through `scripts/cli.ts` (`parseArgs`).
- It is documented in `docs/reference/package-scripts.md#tools`.

## Notes
- Tools run at import time. A tool must do its work as a side effect and read `process.argv.slice(2)`, which is why the runner removes its own name from `argv`.
- npm removes only the first `--`. A second `--` would make `parseArgs` treat later flags as positionals, so `reencrypt -- --dry-run` would run for real. The runner refuses this case.
- `scenarios/` is not shipped in the image. `scenario:tls` is hidden from the list and treated as unknown when its file is absent.
- The `#!/usr/bin/env tsx` shebang means it runs under `tsx`. It uses `__dirname`, so it expects a CommonJS-style context.
