---
source: tests/integration/scenarios/run-live.test.ts
source_sha256: 7a2beadc8d017221ff2965f4e8e9f9901423e555dcc343b5626873855b6fca54
context_sha256: a1ad797f30eb9a2d9c36ff4a5d86024db45e452b91fdeaf9d75504ea48d98dc1
generated_at: 2026-12-24T23:37:46.099187+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/scenarios/run-live.test.ts

## Purpose
Integration test for the safety gates of the `scenarios/run-live.ts` entry point. That entry mounts an unauthenticated control surface over real services, so a disallowed environment must stop the process before it connects to anything. The test runs the entry as a real child process, because importing it would boot it.

## Key elements
- `TSX_BIN`: path to the `tsx` binary under `REPO_ROOT`'s `node_modules`, used to run the entry.
- `REFUSAL_TIMEOUT_MS`: 60-second timeout covering module load plus the refusal.
- `EntryResult`: `{ status, output }`. `status` is the exit code, or `null` if a signal ended the process. `output` is stdout and stderr combined.
- `ALLOWED`: a baseline of an allowed start (`NODE_ENV=development`, `NODE_E2E_RUN=1`, `NODE_HOST=127.0.0.1`).
- `runLive(env)`: spawns `scenarios/run-live.ts` with `execFile` and no blocking. The environment is `process.env`, then `ALLOWED`, then the overrides. Variables set to `undefined` are removed. It resolves on `close` with the status and collected output.
- The single test case sets `NODE_ENV=production`, `NODE_E2E_RUN=0` and `NODE_HOST=0.0.0.0`. It expects a non-zero exit and output containing `live entry refused to start`, `NODE_ENV`, `NODE_E2E_RUN` and `NODE_HOST`.

## Relationships
- `tests/support/paths.ts`: supplies `REPO_ROOT` (imported as `@tests/paths`), used for the `tsx` binary path and the child's `cwd`.
- `scripts/mutation/ci/cli.ts`: no interaction is visible in this file.

## Notes
- The child is spawned asynchronously, not with a synchronous call. A blocked event loop would stall the shared `mongod`'s log pipe. The file's header comment points to a sibling `apply` test for this rationale.
- The `execFile` callback is a no-op, because a non-zero exit is the expected case. Results come from the `close` event.
- Only the all-three-violated case is tested here. The header comment says each condition's logic is covered by call in a separate unit-level test.
- The header comment cites a design doc section, "the live entry" in the demo-profile build doc.
