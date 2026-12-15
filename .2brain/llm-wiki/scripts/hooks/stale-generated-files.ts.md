---
source: scripts/hooks/stale-generated-files.ts
source_sha256: b37a82355bb465fbd6774430ad2ee504c46eecc6451ff58e677b42cf0b376f0f
context_sha256: c8e84a444940727db7b9135c0e78cf199708411baad05552db96e053a87023d0
generated_at: 2026-12-14T10:09:20.088330+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/hooks/stale-generated-files.ts

## Purpose
Determines which committed files a regeneration would change. It is the core of the pre-commit hook's "refuse a stale generated file" check. It works from what is being committed rather than the working tree: it exports the git index to a scratch directory, regenerates there, and diffs the result. Unsaved peer edits or files regenerated on disk but never staged therefore can't make a stale commit look fresh.

## Key elements
- `StaleGeneratedOptions` (interface):
  - `repo`: the checkout whose index is being committed.
  - `regenerate(tree)`: callback that regenerates every artifact inside the scratch copy. It owns that copy's environment (e.g. linked `node_modules`, the command to run) and throws on failure.
  - `indexEnvironment?`: environment for the index export. Defaults to `process.env`, so git's `GIT_INDEX_FILE` is kept and partial `git commit -- <paths>` exports its temporary index. Tests pass a clean one.
- `staleGeneratedFiles(options)`: the only export. It:
  1. Creates a temp dir (`verify-generated-*`) under the OS temp directory.
  2. Runs `git checkout-index --all --prefix=<scratch>/` in the repo.
  3. Runs `git init`, then `git add --all` in the scratch dir, so it has its own index to compare against and steps that use `git ls-files` work.
  4. Calls `options.regenerate(scratch)`.
  5. Returns the repo-relative paths from `git diff --name-only -z` (files rewritten) plus `git ls-files --others --exclude-standard -z` (new files not covered by `.gitignore`).
  6. Deletes the scratch dir in a `finally` block.
  - An empty array means every generated file is current. It throws if `regenerate` or any git command fails.
- `git` and `paths` (internal helpers): run a git command with `execFileSync`, and split NUL-terminated `-z` output into paths.

## Relationships
- `scripts/git-base.ts`: provides `gitEnvironment()`, the clean environment used for all git commands inside the scratch repo.
- `scripts/hooks/check-generated-fresh.ts`: the pre-commit hook that consumes this module. It supplies the `regenerate` callback and acts on the returned paths.
- `tests/unit/scripts/hooks/stale-generated-files.test.ts`: unit tests for this module.

## Notes
- The trailing slash in `--prefix=<dir>/` is required by `git checkout-index`.
- The export-side git command uses `indexEnvironment`. Every command in the scratch repo uses the clean environment, so the outer commit's `GIT_INDEX_FILE` doesn't affect it.
