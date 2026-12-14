---
source: scripts/audit/check-clean.ts
source_sha256: b78cf0d6ff9ce8448a20213a1fc776fa4a241e06ee95e77c31127db6158ded2d
context_sha256: 32047144cc10e9262d820e113cc5cb491cbafd6c82c77997540b0fc689c4eeff
generated_at: 2026-12-14T07:06:50.301076+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/audit/check-clean.ts

## Purpose
The audit "tripwire" (rule 6 of `scripts/audit/RULES.md`): it detects whether an audit wrote anything outside its own run folder. It snapshots the state of one or more git repos before the audit and compares it afterwards. The logic lives apart from the CLI wrapper so the unit test can import it without executing it.

## Key elements
- `RepoSnapshot`: a record of string arrays, one entry per line, for the views `head`, `refs`, `stash`, `status`, `index` and `content`.
- `VIEWS`: the `git` arguments for each view other than `content`. They are `rev-parse HEAD`, `for-each-ref`, `stash list`, `status --porcelain=v2 --ignored` and `ls-files -s`.
- `git(repo, args)`: runs git through `execFileSync` and returns the non-empty output lines. It sets `GIT_OPTIONAL_LOCKS=0` so the check never takes the index lock, and uses a 256 MiB output buffer.
- `GUARDED_OUTPUTS`: pathspecs for gitignored outputs an audit must not rewrite. These are `openapi.yaml`, `asyncapi*.yaml`, generated `.ts` files, `contracts/rest.generated`, `reports`, `tmp/reports` and `.work`.
- `hashContent(repo)`: returns `<sha256> <path>` rows for the guarded ignored outputs, all untracked files and all tracked-but-modified files. A missing file is hashed as `missing`. This catches content changes that git status cannot see.
- `snapshotRepo(repo)`: exported. It builds a full `RepoSnapshot`.
- `isInsideRunFolder(line, folder)`: checks whether a diff row's path is the run folder, a parent of it, or inside it.
- `diffSnapshots(before, after, folder)`: exported. It returns `- view: line` and `+ view: line` rows for lines present in only one snapshot, excluding rows about the run folder.
- `repoRoot(repo)`: resolves the repo top-level via `git rev-parse --show-toplevel`.
- `snapshotFile(runFolder, root)`: exported. It returns `.tripwire.<basename>-<8-char sha256 of root>.json` inside the run folder.
- `parseArguments(argv)`: reads `<mode> <run-folder>` plus repeatable `--repo <path>` flags. The current directory `.` is always included.
- `main(argv)`: exported entry point.
  - `snapshot` mode writes a snapshot file per repo into the run folder, creating it if needed.
  - `compare` mode reads the saved snapshots, diffs them against fresh ones, and prints `Tripwire: clean` or `Tripwire: CHANGED:` followed by the differing rows.
  - Exit codes are 0 for clean or a snapshot taken, 1 for changes, and 2 for bad usage.

## Relationships
- `scripts/audit/run-check-clean.ts` is the runnable wrapper that calls `main`. Usage and exit codes are documented there.
- `scripts/git-base.ts` supplies `gitEnvironment()`, the base environment for every git call.
- `tests/unit/scripts/audit/check-clean.test.ts` unit-tests the exports of this file.
- `tests/unit/scripts/mutation/ci/waves.test.ts` is a graph neighbor. Nothing in this file shows how the two relate.

## Notes
- A missing snapshot in `compare` mode is reported as a change (`no snapshot, run snapshot first`), so the result is exit 1, not 2.
- `status --ignored` lists an ignored folder as one entry, so changes inside it are invisible to that view. This is why `GUARDED_OUTPUTS` are hashed by content.
- The snapshot filename includes a hash of the repo path because backend and frontend worktrees can share a basename (for example `slot-4`) and would overwrite each other's snapshot.
- The comments say `GUARDED_OUTPUTS` is shared by identical "twin copies" of this file in two repos. A path that one repo lacks matches nothing.
- A usage error is also returned when `runFolder` resolves to the current directory, which is what an empty run-folder argument produces.
