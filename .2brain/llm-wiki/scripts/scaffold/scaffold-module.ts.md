---
source: scripts/scaffold/scaffold-module.ts
source_sha256: 709600f71aca580391f1948fbbdfb7e8ab273da26f2f4b04ada610dc7f24fd60
context_sha256: f4a41b0ac7b09ce7baee53d169e0fa39c4ba11fd29f9268c191f1b32f56ace5f
generated_at: 2026-12-14T07:24:25.658048+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/scaffold/scaffold-module.ts

## Purpose
CLI entry point for `npm run scaffold:module -- <name> [options]`. It creates a working module from the template (cut from the example module's core), writes the module folder and its docs page, and then runs `regenerate --no-sync` so generated types exist for the first compile. It also prints the decisions it can't make for the author.

## Key elements
- `OPEN_DECISIONS`: the list of messages printed after a successful run. They cover:
  - `personalData` defaults to `"none"`.
  - Only the admin role holds the new permission set.
  - No rate limits are declared.
  - TODOs remain in the generated module files and in `docs/modules/<name>.md`.
- `main(argv)`: the orchestration, returning an exit code.
  1. Parses the arguments. If parsing returns a refusal, it prints the error plus `USAGE` and returns 1.
  2. Calls `applyScaffold(REPO_ROOT, options, formatWithRepoConfig)`. If that rejects, it prints `[scaffold] refused:` with the error message and returns 1.
  3. Logs how many files were written and the kebab-case name that was registered.
  4. If `options.regenerate` is set, it runs `npm run regenerate -- --no-sync` with inherited stdio. A non-zero status is returned as the exit code.
  5. Prints the open decisions and returns 0.
- The top-level `main(process.argv.slice(2))` call sets `process.exitCode` from the returned code. An unexpected throw is logged and sets exit code 1.

## Relationships
- `./options`: supplies `parseArguments`, `isRefusal` and `USAGE` for argument handling.
- `./apply`: `applyScaffold` does the actual file writing and registration. It returns a plan that this file uses to report the number of files written and the registered name.
- `./format-text`: `formatWithRepoConfig` is passed to `applyScaffold` as the formatter.
- `../modules-on-disk`: provides `REPO_ROOT`, used as the scaffold target and as the `cwd` for the regenerate subprocess.

## Notes
- The regenerate step is conditional on `options.regenerate`. The comment in the code says it bundles the new fragment and generates the client and Zod schemas the module imports.
- Refusals and apply failures are reported separately. The first is a bad-arguments error with usage text. The second is a "refused" error from `applyScaffold`.
- The file header points to a "what it does not decide" section in the project's module scaffolder documentation.
