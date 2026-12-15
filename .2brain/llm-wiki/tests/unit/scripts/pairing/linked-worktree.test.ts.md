---
source: tests/unit/scripts/pairing/linked-worktree.test.ts
source_sha256: d6818d173f932cc0e555bf94effdb45ee7f5e4a124aca02747d2542932f95b8e
context_sha256: d6926d4fe5b64a16741b3ecc9592e813b28b73ea8b31b9db2580bdf63653799d
generated_at: 2026-12-14T14:15:44.489550+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/pairing/linked-worktree.test.ts

## Purpose
Jest tests for `isLinkedWorktree`, `writesIntoMainFromWorktree`, and the `sync:frontend` refusal built on them. Everything runs against real throwaway git repositories, because git decides which checkout is a worktree and a stubbed git would only test the stub. The CLI is also run end to end to prove the guard is wired in.

## Key elements
- `TSX` / `SYNC`: absolute paths to the repo's `tsx` binary and to `scripts/pairing/sync-to-frontend.ts`. The CLI runs from a directory with no `node_modules`, so relative paths would not work.
- `REFUSAL` (`'Refusing to write into'`) and `GATE_REFUSAL` (`'Refusing to copy'`): the stderr strings for the guard and for the staleness gate that comes after it.
- `sandbox`: a temp directory created in `beforeEach` and removed in `afterEach`.
- `git(directory, ...argv)`: runs git with a test identity, so commits work on a bare CI runner. It uses `gitEnvironment()` and throws on a non-zero exit.
- `makeRepository(name)`: creates a repo with one empty commit and a linked worktree on branch `lane`. It returns `{ main, linked }`.
- `runSync(cwd, frontend, ...flags)`: runs the CLI with `spawnSync`, with `FRONTEND_PATH` set. It returns `{ status, stderr }`.
- Test groups:
  - `isLinkedWorktree`: `false` for a main tree, `true` for a linked worktree, and the same answer from a nested directory. It returns `undefined` outside any git checkout.
  - `writesIntoMainFromWorktree`: `true` only for a linked worktree writing into a frontend main checkout. It is `false` for worktree to worktree, for main to main, and when the frontend is not a git checkout.
  - `sync:frontend from a linked worktree`: without flags, the CLI exits 1 with `REFUSAL` and without `GATE_REFUSAL`. With `--dry`, it gets past the guard and fails at the staleness gate (`GATE_REFUSAL`).

## Relationships
- `scripts/pairing/linked-worktree.ts`: the module under test, providing `isLinkedWorktree` and `writesIntoMainFromWorktree`.
- `scripts/git-base.ts`: provides `gitEnvironment()`, used for the sandbox git calls and for the spawned CLI's environment.

## Notes
- `gitEnvironment()` matters under a pre-commit hook. Git exports `GIT_DIR` and `GIT_WORK_TREE` there, and left in place they override `cwd`. The sandbox git commands would then run against the real checkout and commit junk onto it. The same leak would also affect the CLI's own `isLinkedWorktree` calls.
- `runSync` sets `npm_config_yes=false` and `npm_config_offline=true`. The staleness gate calls `npx tsx`, and without these npx would download tsx from a directory with no `node_modules` instead of failing.
- The `--dry` case passes when the gate fails. The throwaway directory has no contract to check, so `GATE_REFUSAL` is the expected, different error that shows the guard was passed.
- The CLI describe block raises the Jest timeout to 60s, because each case spawns `tsx`.
