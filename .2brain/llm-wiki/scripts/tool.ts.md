---
source: scripts/tool.ts
source_sha256: 8777c840f00636b78a2ea9001c5fd1d313aa57c376b0795cdabbcf8154aa7647
context_sha256: eddc429054e727dce448fc090f0561aeb4a8ca8c3f159b65504d885330f1f308
generated_at: 2026-12-14T07:27:53.997433+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/tool.ts

## Purpose
The single runner for the one-file operator scripts, invoked as `npm run tool -- <name> [args]` (e.g. `npm run tool -- config:check`). With no name it lists the available tools, each with the first prose line of its file's header. An unknown name prints the same list and exits non-zero.

## Key elements
- `TOOLS`: a `ReadonlyMap` from tool name to file path relative to the repo root. It holds `reencrypt`, `config:check`, `db:cache:clear` and `scenario:tls`. The names are the old `npm run` names.
- `root`: the repository root, resolved as one level above `scripts/`.
- `summary(file)`: reads the file's first `/** ... */` docblock and returns its first non-empty line that isn't `@module`. It returns `''` if there is no docblock.
- `listing()`: builds one line per tool, with the name padded to 28 characters followed by the summary. Tools whose files don't exist on disk are filtered out.
- Top-level dispatch (this file runs on load and exports nothing):
  - No name: prints the listing.
  - Unknown name, or a file missing from this build: prints an error plus the listing and exits 1.
  - A second `--` right after the name: prints an error and exits 1.
  - Otherwise: removes the tool name from the process arguments with `splice(2, 1)`, then `import()`s the tool file and logs any rejection and exits 1.

## Relationships
- `tests/unit/scripts/tool.test.ts` is the unit test for this runner.
- `tests/unit/scripts/mutation/ci/waves.test.ts` is listed as a graph neighbor. The file's content shows no direct interaction with it.
- Each tool script is loaded by dynamic `import()`. The tool does its work on import and reads its own flags from the process arguments.

## Notes
- `scenarios/` is not shipped in the image, so `scenario:tls` only appears in the listing and only runs where its file exists.
- The extra-`--` guard exists because npm strips only the first `--`. A second one would make the tool's argument parser treat every later flag as a positional, so `reencrypt -- --dry-run` would run for real instead of as a dry run.
- Dropping the tool name from the arguments means each tool sees the same arguments it saw when it had its own `npm run` entry.
- The `#!/usr/bin/env tsx` shebang means the file is meant to run under `tsx`.
