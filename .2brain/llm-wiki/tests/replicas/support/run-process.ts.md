---
source: tests/replicas/support/run-process.ts
source_sha256: 244e7ba692b5de2a49b2943af9ec5a76a59ee0a89a65fb0e1c6e70914c2bb672
context_sha256: a246599f4ab6103e45a5603876018f0943c81dd784e1f89096a0248ef051648e
generated_at: 2026-12-19T06:31:30.332191+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/replicas/support/run-process.ts

## Purpose
Runs one of the plain scripts in the replicas test folder as a separate Node process, using the same environment as the app copies under test. It resolves when the script exits 0. It stands in for a cron container's job: the script shares nothing with the copies except Mongo and Redis.

## Key elements
- `runSupportProcess(env, script, args)` is the only export. It returns `Promise<void>`.
  - It spawns `node --import tsx <script> ...args` with `cwd` set to `REPO_ROOT`.
  - `env` is the environment the copies use, so the script reaches the same Mongo and Redis.
  - `script` is a path under the repository root.
  - stdin is ignored. stdout and stderr are piped and collected.
  - It resolves on exit code 0. On any other code it rejects with an `Error` that holds the script name, the exit code and the combined output.
  - It also rejects on a spawn `error` event.
- `SCRIPT_TIMEOUT_MS` is 60,000. It is passed to `spawn` as `timeout`, and gives the script 60 seconds to connect, write and exit.

## Relationships
- It imports `REPO_ROOT` from `tests/support/paths.ts` (the `@tests/paths` alias) and uses it as the working directory.
- `tests/replicas/rolling-restart.test.ts` and `tests/replicas/shared-state.test.ts` are graph neighbors in the same folder. They are presumably part of the multi-copy suite that the file's header refers to. This file's own content doesn't show how they call it.
- `k8s/drill.ts` is a graph neighbor. This file's content shows no direct interaction with it.

## Notes
- Output is only surfaced on failure, inside the rejection message. On success it is discarded.
- The timeout is enforced by `spawn`. When it fires, the child is killed with the default signal. The process then exits with a null code, so the rejection message reads `exited null`.
- Because `env` is passed whole to `spawn`, the child inherits nothing from the parent's environment beyond what the caller supplies.
