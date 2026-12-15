---
source: scripts/audit/check-clean.ts
source_sha256: b78cf0d6ff9ce8448a20213a1fc776fa4a241e06ee95e77c31127db6158ded2d
context_sha256: 32047144cc10e9262d820e113cc5cb491cbafd6c82c77997540b0fc689c4eeff
generated_at: 2026-12-14T09:56:03.713509+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/audit/check-clean.ts

## Purpose
The audit "tripwire" (rule 6 of `scripts/audit/RULES.md`). It snapshots the state of one or more git repos before an audit and compares it afterwards, reporting anything that changed outside the audit's own run folder. The logic lives here, apart from the CLI wrapper, so its unit test can import it without running it.

## Key elements
- `RepoSnapshot`: type with six string-array views: `head`, `refs`, `stash`, `status`, `index`, `content`. Each entry is one line.
- `VIEWS` (internal): the `git` arguments for each view except `content` (`rev-parse HEAD`, `for-each-ref`, `stash list`, `status --porcelain=v2 --ignored`, `ls-files -s`).
- `git` (internal): runs git in a repo with a 256 MiB output buffer and returns the non-empty lines. It sets `GIT_OPTIONAL_LOCKS=0` so `git status` doesn't take the index lock, and builds its environment from `gitEnvironment()`.
- `GUARDED_OUTPUTS` (internal): pathspecs for gitignored outputs that must not be rewritten (`openapi.yaml`, `asyncapi*.yaml`, `*.generated.ts` files, `contracts/rest.generated`, `reports`, `tmp/reports`, `.work`).
- `hashContent` (internal): returns `<sha256> <path>` rows for the guarded ignored outputs, all untracked files, and tracked files modified in the work tree. A missing file is hashed as `missing`.
- `snapshotRepo(repo)`: builds a full `RepoSnapshot`.
- `diffSnapshots(before, after, folder)`: returns `- view: line` and `+ view: line` rows for lines in only one snapshot, dropping rows that concern the run folder (see `isInsideRunFolder`).
- `snapshotFile(runFolder, root)`: path of the snapshot JSON, `.tripwire.<basename>-<8-char sha256 of root path>.json`, inside the run folder.
- `main(argv)`: handles `snapshot|compare <run-folder> [--repo <path>...]`. It returns exit code 0 (snapshot taken, or clean), 1 (changes found), or 2 (bad usage).

## Relationships
- `scripts/audit/run-check-clean.ts` is the runnable entry point. It holds the usage and exit-code documentation and calls `main`.
- `scripts/git-base.ts` supplies `gitEnvironment()`, the base environment for every git call.
- `tests/unit/scripts/audit/check-clean.test.ts` is the unit test for this module's exports.
- `tests/unit/scripts/mutation/ci/waves.test.ts` is a graph neighbor, but nothing in this file shows how the two interact.

## Notes
- The current directory (`.`) is always included as a repo, and `--repo` adds more. Each is resolved to its git top-level before snapshotting.
- `status --ignored` reports an ignored folder as a single entry, so changes inside one go unseen. The content hashing of `GUARDED_OUTPUTS` covers this for the listed paths only.
- The snapshot filename includes a hash of the full repo path. Worktrees that share a basename (for example two `slot-4` directories) would otherwise overwrite each other's snapshots.
- `isInsideRunFolder` treats a line as inside the run folder when its last space-separated token equals the folder, or is a parent or child of it. This means a status entry for a parent directory of the run folder is also ignored.
- In `compare` mode, a repo with no snapshot file is reported as a change, so it returns exit code 1.
- A `runFolder` argument that is missing or empty resolves to the current directory and is rejected as a usage error.
