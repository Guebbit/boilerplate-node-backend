---
source: scripts/scaffold/scaffold-module.ts
source_sha256: 709600f71aca580391f1948fbbdfb7e8ab273da26f2f4b04ada610dc7f24fd60
context_sha256: f4a41b0ac7b09ce7baee53d169e0fa39c4ba11fd29f9268c191f1b32f56ace5f
generated_at: 2026-12-14T10:13:56.723073+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/scaffold/scaffold-module.ts

## Purpose
CLI entry point behind `npm run scaffold:module -- <name> [options]`. It creates a working module from the template (cut from the example module's core), writes the module folder and its docs page, and optionally runs `regenerate --no-sync` so generated types exist for the first compile. It also prints the decisions it deliberately does not make for the author.

## Key elements
- `OPEN_DECISIONS` — list of messages printed after a successful run: `personalData` is `"none"`, only admin holds the new permission set, no rate limits are declared, and TODOs remain in `module.yaml`, `module.ts` and `docs/modules/<name>.md`.
- `main(argv)` — the orchestration, returning an exit code:
  1. Parses arguments. On a refusal it prints the error plus `USAGE` and returns 1.
  2. Calls `applyScaffold(REPO_ROOT, options, formatWithRepoConfig)`. If that rejects, it prints `[scaffold] refused:` with the error message and returns 1.
  3. Logs how many files were written and that the module's kebab-case name was registered.
  4. If `options.regenerate` is set, runs `npm run regenerate -- --no-sync` via `spawnSync` with inherited stdio, and returns its non-zero status on failure.
  5. Prints `OPEN_DECISIONS` and returns 0.
- Top-level `main(process.argv.slice(2)).then(...)` — sets `process.exitCode` from the returned code. An unexpected rejection is logged and sets exit code 1.

## Relationships
- `./options` — supplies `parseArguments`, `isRefusal` and `USAGE` for CLI parsing and error output.
- `./apply` — `applyScaffold` does the actual file writing and registration and returns a plan describing the files written and the module's names.
- `./format-text` — `formatWithRepoConfig` is passed into `applyScaffold` as the formatter.
- `../modules-on-disk` — provides `REPO_ROOT`, used as the scaffold target and as the working directory for the regenerate subprocess.

## Notes
- The regenerate step runs `npm run regenerate -- --no-sync`. According to the code comment, it bundles the new fragment and generates the client and Zod schemas that the module imports.
- Failures from `applyScaffold` are swallowed into an exit code of 1 after logging. Only the error's `message` is printed, and a non-`Error` rejection prints an empty message.
- If regenerate fails, the `OPEN_DECISIONS` list is not printed, although the files have already been written.
