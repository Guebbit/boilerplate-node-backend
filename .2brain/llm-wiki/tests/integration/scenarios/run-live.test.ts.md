---
source: tests/integration/scenarios/run-live.test.ts
source_sha256: e5f4458186a96fe0e8f7366777e6d710e67f5612c89fdd18ba78b7801568b649
context_sha256: a1ad797f30eb9a2d9c36ff4a5d86024db45e452b91fdeaf9d75504ea48d98dc1
generated_at: 2026-12-14T08:41:54.053541+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/scenarios/run-live.test.ts

## Purpose
Integration test for the gates in `scenarios/run-live.ts`, the live entry point that mounts an unauthenticated control surface over real services. It runs the entry as a real child process and checks that each missing safety condition makes it exit non-zero and refuse to start before connecting to anything. Importing the entry would boot it, which is why it is spawned instead.

## Key elements
- `TSX_BIN`: path to the `tsx` binary under `REPO_ROOT`, used to run the entry.
- `REFUSAL_TIMEOUT_MS`: 60s per-test timeout, covering module load plus the refusal.
- `EntryResult`: `{ status, output }`, where `status` is the exit code (`null` if a signal ended the process) and `output` is the combined stdout and stderr.
- `ALLOWED`: the baseline environment of an allowed start (`NODE_ENV=development`, `NODE_E2E_RUN=1`, `NODE_HOST=127.0.0.1`). Each case breaks one of these.
- `runLive(env)`: spawns `tsx scenarios/run-live.ts` asynchronously with `execFile`. It merges `process.env`, `ALLOWED` and the overrides, and drops variables whose value is `undefined`. It resolves on `close` with the status and output. The `execFile` callback is a no-op, since a non-zero exit is the case under test.
- The `it.each` suite covers four refusals. Each expects a non-zero exit, the text `live entry refused to start`, and the name of the offending variable in the output:
  - `NODE_HOST=0.0.0.0`
  - `NODE_HOST` unset
  - `NODE_E2E_RUN` unset
  - `NODE_ENV=production`

## Relationships
- `tests/support/paths.ts`: supplies `REPO_ROOT` (imported as `@tests/paths`). It is used both to locate the tsx binary and as the child's `cwd`.
- `scripts/mutation/ci/cli.ts`: no direct interaction is visible in this file.

## Notes
- The child is spawned asynchronously rather than with a sync call. A blocked event loop would stall the shared `mongod`'s log pipe.
- The test asserts on output text (`live entry refused to start` plus the variable name), so changing the refusal message will break it.
