---
source: tests/unit/scripts/pairing/linked-worktree.test.ts
source_sha256: d6818d173f932cc0e555bf94effdb45ee7f5e4a124aca02747d2542932f95b8e
context_sha256: d6926d4fe5b64a16741b3ecc9592e813b28b73ea8b31b9db2580bdf63653799d
generated_at: 2026-12-14T09:30:22.589452+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/pairing/linked-worktree.test.ts

## Purpose
Jest tests for `isLinkedWorktree` and `writesIntoMainFromWorktree`, plus the `sync:frontend` refusal built on them. Everything runs against real throwaway git repositories, since whether a checkout is a linked worktree is git's answer and a stub would only test the stub.

## Key elements
- `TSX` / `SYNC`: absolute paths to the repo's `tsx` binary and to `scripts/pairing/sync-to-frontend.ts`. The CLI runs from a directory with no `node_modules`, so relative paths would not resolve.
- `REFUSAL` (`'Refusing to write into'`): the guard's message.
- `GATE_REFUSAL` (`'Refusing to copy'`): the staleness gate's message, the next refusal after the guard.
- `sandbox`: a temp directory created in `beforeEach` and removed in `afterEach`.
- `git(directory, ...argv)`: runs git via `execFileSync` with a test identity and `env: gitEnvironment()`. It throws on a non-zero exit.
- `makeRepository(name)`: creates a repo with one empty commit and a linked worktree `<name>-worktree` on branch `lane`. It returns `{ main, linked }`.
- `runSync(cwd, frontend, ...flags)`: runs the CLI through `spawnSync` with `FRONTEND_PATH` set. It returns `{ status, stderr }`.
- `isLinkedWorktree` tests:
  - `false` for a main working tree.
  - `true` for a linked worktree.
  - Answers for the checkout from any nested directory inside it.
  - `undefined` outside any git checkout.
- `writesIntoMainFromWorktree` tests:
  - `true` for a linked backend worktree writing into the frontend's main checkout.
  - `false` for a lane writing into its own frontend worktree.
  - `false` for backend main writing into frontend main.
  - `false` when the frontend is not a git checkout.
- CLI tests:
  - A linked worktree targeting the frontend main exits with status 1 and prints the guard message, not the gate message.
  - With `--dry` the run gets past the guard and fails at the staleness gate.

## Relationships
- `scripts/pairing/linked-worktree.ts`: the module under test. The tests import `isLinkedWorktree` and `writesIntoMainFromWorktree` from it.
- `scripts/git-base.ts`: provides `gitEnvironment()`, used for the git calls in the sandbox and for the spawned CLI's environment.

## Notes
- The CLI under test is `scripts/pairing/sync-to-frontend.ts`, spawned through `tsx` to verify the guard is wired in. The file imports nothing from it.
- `gitEnvironment()` matters under a pre-commit hook. Git exports `GIT_DIR` and `GIT_WORK_TREE` into the hook's process, and those override `cwd`. Without it, the sandbox's `git init`, `commit` and `worktree add` would hit the real checkout and commit junk onto its current branch. The same variables would also leak into the CLI's own `isLinkedWorktree` calls.
- `runSync` sets `npm_config_yes=false` and `npm_config_offline=true` so the staleness gate's `npx tsx` fails instead of downloading `tsx` from a directory with no `node_modules`.
- The `--dry` case expects the staleness gate to fail in the throwaway directory. That different refusal is what shows the run got past the guard.
- `jest.setTimeout(60_000)` is set for the CLI describe block because each case spawns `tsx`, and the default 5 seconds is too tight on a loaded machine.
