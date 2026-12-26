---
source: tests/integration/scenarios/run-live.test.ts
source_sha256: 7a2beadc8d017221ff2965f4e8e9f9901423e555dcc343b5626873855b6fca54
context_sha256: a1ad797f30eb9a2d9c36ff4a5d86024db45e452b91fdeaf9d75504ea48d98dc1
generated_at: 2026-12-25T00:49:24.169609+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/scenarios/run-live.test.ts

## Purpose
Integration test for the safety gates of the `scenarios/run-live.ts` entry point. That entry mounts an unauthenticated control surface over real services. This test checks that a disallowed configuration stops the process before it connects to anything. It spawns the entry as a real child process, because importing it would boot it.

## Key elements
- `TSX_BIN`: path to the `tsx` binary under `REPO_ROOT`'s `node_modules`. It is used to run the entry.
- `REFUSAL_TIMEOUT_MS`: 60-second timeout for module load plus the refusal.
- `EntryResult`: the shape `{ status, output }`. `status` is the exit code, or `null` if a signal ended the process. `output` is the combined stdout and stderr.
- `ALLOWED`: the baseline env of an allowed start (`NODE_ENV=development`, `NODE_E2E_RUN=1`, `NODE_HOST=127.0.0.1`). Each case overrides it.
- `runLive(env)`: runs `scenarios/run-live.ts` through `execFile` with `process.env`, then `ALLOWED`, then the overrides. Variables set to `undefined` are removed. It collects the output and resolves on `close`. The `execFile` callback is a no-op, since a non-zero exit is the expected case.
- The single test sets `NODE_ENV=production`, `NODE_E2E_RUN=0` and `NODE_HOST=0.0.0.0`. It expects a non-zero exit and output that contains `live entry refused to start`, `NODE_ENV`, `NODE_E2E_RUN` and `NODE_HOST`.

## Relationships
- `tests/support/paths.ts`: supplies `REPO_ROOT` (imported as `@tests/paths`). It is used for the `tsx` path and as the child's `cwd`.
- `scripts/mutation/ci/cli.ts`: no interaction is visible in this file's content.

## Notes
- The spawn is asynchronous on purpose. The header comment says a blocked event loop stalls the shared `mongod`'s log pipe.
- One case breaks all three guards at once and asserts that the refusal names each of them. The header says each condition's logic is covered separately by a unit test.
