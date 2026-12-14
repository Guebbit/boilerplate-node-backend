---
source: scripts/hooks/stale-generated-files.ts
generated_at: 2026-12-14T07:19:57.472969+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/hooks/stale-generated-files.ts

## Purpose
Determines which committed files a regeneration would change. It is the core of the pre-commit hook's "refuse a stale generated file" check. It works from what is being committed, not from the working tree. It exports the index to a scratch folder, regenerates there, and diffs the result. Unsaved peer edits or files regenerated on disk but never staged therefore cannot make a stale commit look fresh. The approach follows the same shape as Kubernetes' `verify-generated.sh`.

## Key elements
- `StaleGeneratedOptions` (interface):
  - `repo`: the checkout whose index is being committed.
  - `regenerate(tree)`: callback that regenerates every artifact inside the scratch copy. It owns that copy's environment (e.g. linked `node_modules`, the command to run) and throws on failure.
  - `indexEnvironment?`: environment for the index export. Defaults to `process.env`, which keeps git's `GIT_INDEX_FILE` so a partial `git commit -- <paths>` exports its temporary index. Tests pass a clean one.
- `staleGeneratedFiles(options)`: the sole export.
  1. Creates a temp dir (`verify-generated-*`).
  2. Runs `git checkout-index --all --prefix=<scratch>/` in the repo.
  3. Runs `git init` and `git add --all` in the scratch dir, so it has its own index and `git ls-files` works there.
  4. Calls `regenerate(scratch)`.
  5. Returns repo-relative paths from `git diff --name-only -z` (files rewritten) plus `git ls-files --others --exclude-standard -z` (files added that no `.gitignore` covers).
  6. Always removes the scratch dir in a `finally`.
  - An empty array means every generated file is current. It throws if `regenerate` or any git command fails.
- `git` and `paths` (private helpers): run a git command with `execFileSync`, and split NUL-terminated `-z` output into paths.

## Relationships
- `scripts/git-base.ts`: provides `gitEnvironment()`. Its result is used as the clean environment for all git commands inside the scratch repo.
- `scripts/hooks/check-generated-fresh.ts`: the pre-commit hook that consumes `staleGeneratedFiles`. It supplies the `regenerate` callback and leaves `indexEnvironment` at its default.
- `tests/unit/scripts/hooks/stale-generated-files.test.ts`: unit tests for this module. Per the `indexEnvironment` docs, tests pass a clean environment.

## Notes
- Only the index export uses `indexEnvironment`. Commands in the scratch repo always use the clean `gitEnvironment()`, so the outer `GIT_INDEX_FILE` does not leak into them.
- The `--prefix` value needs a trailing slash.
- `regenerate` has to work inside the scratch repo, which has no history. Steps that need git there (such as the module graph via `git ls-files`) rely on the `git init`/`add` step.
