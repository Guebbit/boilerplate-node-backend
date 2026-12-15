---
source: tests/integration/scenarios/run-live.test.ts
source_sha256: e5f4458186a96fe0e8f7366777e6d710e67f5612c89fdd18ba78b7801568b649
context_sha256: a1ad797f30eb9a2d9c36ff4a5d86024db45e452b91fdeaf9d75504ea48d98dc1
generated_at: 2026-12-14T13:15:44.257202+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/scenarios/run-live.test.ts

## Purpose
Integration test for the safety gates of the `scenarios/run-live.ts` entry point. That entry mounts an unauthenticated control surface over real services, so each missing safety condition must stop the process before it connects to anything. The test launches the real entry as a child process, because importing it would boot it, and checks for a non-zero exit and a refusal message.

## Key elements
- `TSX_BIN`: path to the `tsx` binary under `REPO_ROOT`'s `node_modules`, used to run the entry.
- `REFUSAL_TIMEOUT_MS`: 60,000 ms per-case timeout, which covers module load and the refusal.
- `EntryResult`: `{ status, output }`. `status` is the exit code, or `null` if a signal ended the process. `output` is combined stdout and stderr.
- `ALLOWED`: a valid start configuration (`NODE_ENV=development`, `NODE_E2E_RUN=1`, `NODE_HOST=127.0.0.1`). Each case breaks one of these.
- `runLive(env)`: spawns `scenarios/run-live.ts` asynchronously with `execFile`. It merges `process.env`, then `ALLOWED`, then the overrides, and drops variables set to `undefined`. It resolves on the child's `close` event and rejects on `error`. The `execFile` callback is a no-op, because a non-zero exit is the expected outcome.
- `describe('scenarios/run-live.ts')` with an `it.each` over four refusal cases:
  - `NODE_HOST` set to `0.0.0.0`
  - `NODE_HOST` unset
  - `NODE_E2E_RUN` unset
  - `NODE_ENV=production`
  
  Each case expects a non-zero exit, output containing `live entry refused to start`, and output naming the offending variable.

## Relationships
- `tests/support/paths.ts`: supplies `REPO_ROOT` (imported as `@tests/paths`). It is used both as the child's `cwd` and to locate the tsx binary.
- `scripts/mutation/ci/cli.ts`: the graph lists it as a neighbor, but this file has no visible interaction with it.

## Notes
- The child is spawned asynchronously rather than synchronously. The header says a blocked event loop would stall the shared `mongod`'s log pipe.
- Each case sets exactly one variable away from the allowed baseline, so a failure points to a single guard.
- The file header describes a unit-test counterpart that covers each condition's logic by direct call. This file covers the same conditions through the real process.
