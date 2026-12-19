---
source: scripts/hooks/stale-generated-files.ts
generated_at: 2026-12-19T04:31:07.672977+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/hooks/stale-generated-files.ts

## Purpose
Determines which committed files a regeneration would change. It is the core of the pre-commit hook's "refuse a stale generated file" check. It works from what is being committed rather than the working tree. It exports the git index to a scratch folder, regenerates there, and diffs the result against the export. Unsaved peer edits and files regenerated on disk but never staged therefore can't make a stale commit look fresh. The file's header notes the approach has the same shape as Kubernetes' `verify-generated.sh`.

## Key elements
- **`StaleGeneratedOptions`** (interface) has these fields:
  - `repo`: the checkout whose index is being committed.
  - `regenerate(tree)`: regenerates every artifact inside the scratch copy. It owns that copy's environment (linked `node_modules`, the command to run) and throws on failure.
  - `indexEnvironment?`: the environment for the index export. It defaults to `process.env`, so git's own `GIT_INDEX_FILE` is kept and a partial `git commit -- <paths>` exports its temporary index. Tests pass a clean environment.
- **`staleGeneratedFiles(options)`** returns repo-relative paths that regeneration rewrote, or added without them being tracked. An empty array means every generated file in the commit is current. It does the following:
  1. Creates a temp directory (`verify-generated-*`).
  2. Runs `git checkout-index --all --prefix=<scratch>/` against `repo`.
  3. Runs `git init` and `git add --all` in the scratch directory, so there is an index to compare against and `git ls-files` works for steps like the module graph.
  4. Calls `options.regenerate(scratch)`.
  5. Collects `git diff --name-only -z` (rewritten files) plus `git ls-files --others --exclude-standard -z` (new files not covered by `.gitignore`).
  6. Removes the scratch directory in a `finally` block.
- **`git`** and **`paths`** are internal helpers. `git` wraps `execFileSync` and returns stdout. `paths` splits NUL-terminated `-z` output and drops empty entries.

## Relationships
- Imports `gitEnvironment` from `scripts/git-base.ts`. The scratch-repo commands (`init`, `add`, `diff`, `ls-files`) run under this "clean" environment.
- `scripts/hooks/check-generated-fresh.ts` is the pre-commit hook this module serves. It supplies `repo` and `regenerate`.
- `tests/unit/scripts/hooks/stale-generated-files.test.ts` tests this module. It can pass a clean `indexEnvironment`.

## Notes
- Throws if `regenerate` or any git command fails. The scratch directory is still cleaned up.
- The trailing slash in `--prefix=<scratch>/` is required by `git checkout-index`.
- Only the index export uses `indexEnvironment`. Everything after it deliberately uses the clean git environment.
