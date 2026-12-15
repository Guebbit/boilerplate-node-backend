---
source: tests/replicas/support/run-process.ts
generated_at: 2026-12-14T13:21:41.871891+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/replicas/support/run-process.ts

## Purpose
Runs one of the plain scripts in this folder as a separate Node process against the test rig's Mongo and Redis, and resolves once it exits 0. It stands in for what a cron container's job is to the app copies: a process that shares nothing with them except the two stores.

## Key elements
- `runSupportProcess(env, script, args)`: returns a `Promise<void>`.
  - It spawns `node --import tsx <script> ...args` with the repository root (`REPO_ROOT`) as the working directory.
  - `env` is passed as the child's whole environment. It is meant to be the copies' environment, so the script reaches the same Mongo and Redis.
  - `script` is a path under the repo root. `args` are its command-line arguments.
  - It resolves on exit code 0. On any other code it rejects with an `Error` that names the script and the exit code and includes the collected stdout and stderr.
  - It also rejects on a spawn `error` event.
- `SCRIPT_TIMEOUT_MS` (60,000 ms, not exported): the timeout passed to `spawn`. It is the time a script gets to connect, write and exit.

## Relationships
- It imports `REPO_ROOT` from `tests/support/paths.ts` (the `@tests/paths` alias) to set the working directory.
- The graph links it to `tests/replicas/rolling-restart.test.ts` and `tests/replicas/shared-state.test.ts`. These multi-copy suite tests are the intended callers, but the file itself doesn't show their calls.
- It is also linked to `k8s/drill.ts`, but nothing in this file shows how the two interact.

## Notes
- stdin is ignored. stdout and stderr are both piped into one buffer, which is only surfaced in the rejection message. Output from a successful run is discarded.
- The timeout is Node's `spawn` `timeout` option, which kills the child when it expires. A killed child exits with a null code, so the error reads `exited null`.
- `env` is not merged with `process.env`. The caller must supply everything the script needs, including `PATH`.
- The module doc references `docs/build/replicas-testing.md#the-multi-copy-suite` for background.
