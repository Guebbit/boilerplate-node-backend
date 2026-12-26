---
source: scripts/hooks/stale-generated-files.ts
source_sha256: b37a82355bb465fbd6774430ad2ee504c46eecc6451ff58e677b42cf0b376f0f
context_sha256: c8e84a444940727db7b9135c0e78cf199708411baad05552db96e053a87023d0
generated_at: 2026-12-24T23:22:10.463940+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/hooks/stale-generated-files.ts

## Purpose
Determines which committed files a regeneration would change. It is the core of the pre-commit hook's "refuse a stale generated file" check. It works from what is being committed rather than the working tree. It exports the git index to a scratch folder, regenerates there, and diffs the result. Unsaved edits or unstaged regenerated files therefore can't make a stale commit look fresh. The approach follows the same shape as Kubernetes' `verify-generated.sh`, an external script.

## Key elements
- `StaleGeneratedOptions` is the input interface:
  - `repo` is the checkout whose index is being committed.
  - `regenerate(tree)` regenerates every artifact inside the scratch copy. The caller owns that copy's environment, such as linked `node_modules` and the command to run. It throws on failure.
  - `indexEnvironment` (optional) is the environment for the index export. It defaults to `process.env`, which keeps git's `GIT_INDEX_FILE` so a partial `git commit -- <paths>` exports its temporary index. Tests pass a clean environment.
- `staleGeneratedFiles(options)` is the main export. It does the following:
  1. Creates a temp dir (`verify-generated-*`).
  2. Runs `git checkout-index --all --prefix=<scratch>/` against the repo.
  3. Runs `git init` and `git add --all` in the scratch dir, so the export has its own index. This also lets steps that call `git ls-files` work there.
  4. Calls `options.regenerate(scratch)`.
  5. Returns the repo-relative paths from `git diff --name-only -z`, meaning files the regeneration rewrote. It appends the paths from `git ls-files --others --exclude-standard -z`, meaning new files not covered by `.gitignore`.
  6. Removes the scratch dir in a `finally` block.
  An empty array means every generated file in the commit is current.
- `git` is a private helper wrapping `execFileSync('git', …)` with a given cwd and env.
- `paths` is a private helper that splits NUL-terminated `-z` output into a list of paths.

## Relationships
- `scripts/git-base.ts` provides `gitEnvironment()`. It supplies the clean environment used for every git command run inside the scratch repo.
- `scripts/hooks/check-generated-fresh.ts` is the pre-commit hook that uses this module. It supplies the `regenerate` callback and consumes the returned stale paths.
- `tests/unit/scripts/hooks/stale-generated-files.test.ts` is the unit test. It exercises this module, using the `indexEnvironment` override.

## Notes
- The scratch directory is always deleted, even when `regenerate` or git throws. Those errors propagate to the caller.
- The `--prefix` value needs its trailing slash.
- Only the index export uses the caller's environment. The scratch-repo commands always use the clean git environment.
