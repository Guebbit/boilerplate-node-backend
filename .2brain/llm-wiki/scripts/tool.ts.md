---
source: scripts/tool.ts
source_sha256: c6350ac706d5070fe570055ea753d49a6d8adafaaae6a0d43610a9529bf387e3
context_sha256: eddc429054e727dce448fc090f0561aeb4a8ca8c3f159b65504d885330f1f308
generated_at: 2026-12-14T10:17:30.847998+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/tool.ts

## Purpose
The single runner for the one-file operator scripts, invoked as `npm run tool -- <name> [args]` (e.g. `npm run tool -- config:check`). It maps tool names to script files, lists the available tools when run without a name, and otherwise imports the chosen script so it runs with its own arguments.

## Key elements
- `TOOLS`: a read-only map from tool name to a repo-root-relative file path. The entries are `reencrypt`, `config:check`, `access:bootstrap`, `ops:reapply-erasures`, `refresh:breached-passwords`, `db:cache:clear` and `scenario:tls`. The names are the old `npm run` names.
- `root`: the repository root, resolved as one level above `scripts/`.
- `summary(file)`: returns the first prose line of a file's leading `/** ... */` docblock, skipping a `@module` tag. It returns `''` if there is no docblock.
- `listing()`: formats one line per tool, as a padded name followed by the summary. It includes only tools whose files exist on disk.
- Top-level dispatch, which depends on the arguments:
  - **No name:** prints the tool list.
  - **Unknown name, or a file missing from this build:** prints an error plus the list to stderr and exits 1.
  - **Second `--` right after the name:** prints a "Drop the extra --" error and exits 1.
  - **Otherwise:** removes the tool name from `process.argv` and dynamically `import()`s the tool's file. An import failure is logged and exits 1.

## Relationships
- Covered by `tests/unit/scripts/tool.test.ts`.
- `tests/unit/scripts/mutation/ci/waves.test.ts` is a graph neighbor, but the file content shows no direct interaction with it.
- The tool scripts it imports live in `scripts/ops/`, `scripts/db/`, `src/modules/access/scripts/`, `src/modules/account/scripts/` and `scenarios/tools/`.

## Notes
- Tools do their work on import and read their own flags from `process.argv.slice(2)`. That is why the runner splices its own name out of `argv` first.
- The double-`--` check exists because npm strips only the first `--`. A second one would make the flag parser used by the tools treat every later flag as a positional, so `reencrypt -- --dry-run` would run for real instead of as a dry run.
- `scenarios/` is not shipped in the image, so `scenario:tls` disappears from the list when its file is absent.
- To add a tool, register it in `TOOLS`. Its file must run its work at import time.
