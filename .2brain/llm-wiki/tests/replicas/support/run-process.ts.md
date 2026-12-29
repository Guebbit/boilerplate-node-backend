---
source: tests/replicas/support/run-process.ts
source_sha256: 244e7ba692b5de2a49b2943af9ec5a76a59ee0a89a65fb0e1c6e70914c2bb672
context_sha256: f234ac882b4e6434cde7783868a4d1010818f6eecf589af660801752e1056d6c
generated_at: 2026-12-29T06:42:06.385685+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/replicas/support/run-process.ts

## Purpose
Runs one of the replicas test folder's plain scripts as a separate Node process against the test rig's Mongo and Redis, and resolves once it exits 0. It stands in for a cron container's job in the multi-copy suite: the process shares nothing with the app copies except those two stores.

## Key elements
- `runSupportProcess(env, script, args)`: returns a `Promise<void>`.
  - It spawns `node --import tsx <script> ...args` with the repository root as `cwd` and the given `env`.
  - `script` is a path under the repo root.
  - stdin is ignored. stdout and stderr are piped and collected.
  - It resolves on exit code 0. On any other code it rejects with an `Error` containing the script name, the exit code and the combined output.
  - It also rejects on a spawn `error` event.
- `SCRIPT_TIMEOUT_MS` (60,000 ms, not exported): passed as the spawn `timeout`, so the script has 60 seconds to connect, write and exit.

## Relationships
- Imports `REPO_ROOT` from `@tests/paths` (`tests/support/paths.ts`) to set the working directory.
- The sibling tests `rolling-restart.test.ts` and `shared-state.test.ts` are its graph neighbors, so they are presumably the callers. The file content doesn't show their usage. Both are in `tests/replicas/`.
- The module doc points to `docs/build/replicas-testing.md#the-multi-copy-suite`.

## Notes
- `env` is passed as the child's whole environment, with no merge with `process.env`. Callers must supply everything the script needs, including the Mongo and Redis connection settings.
- When the timeout kills the child, `code` is `null`. The rejection message then reads `exited null`, followed by any output captured so far.
- Output is only shown on failure. A successful run discards it.
