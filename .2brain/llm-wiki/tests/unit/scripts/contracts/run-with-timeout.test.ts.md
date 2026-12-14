---
source: tests/unit/scripts/contracts/run-with-timeout.test.ts
source_sha256: 3fb509edaa9662cb4be1a369748e353d31a35ad6e06d8c4efc7467b21fa9b66b
context_sha256: fb89aeef9e7fceb1b6fbd9b61574032862e142ebfd63fd609752ae6102ac8030
generated_at: 2026-12-14T09:23:51.139834+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/contracts/run-with-timeout.test.ts

## Purpose
Unit tests for `runWithTimeout` in `scripts/contracts/run-with-timeout.ts`. They check that a hung child process is killed with a descriptive timeout error, and that other command failures are not disguised as timeouts.

## Key elements
- **`describe('runWithTimeout')`**: the only suite, with two tests that spawn real `node` subprocesses.
- **Timeout test**: runs `node -e 'setInterval(() => {}, 1000)'`, a process that never exits, with a 300 ms timeout. It expects the call to throw `CommandTimeoutError`. It also expects the message to match `/node -e setInterval.*300 ms/`, so the message names the command and the timeout. The call is made twice, once per assertion.
- **Non-timeout test**: runs `node -e 'process.exit(3)'` with a 10,000 ms timeout. It expects a throw matching `/Command failed/`, which shows that ordinary failures pass through "untouched".

## Relationships
- Imports `CommandTimeoutError` and `runWithTimeout` from `scripts/contracts/run-with-timeout.ts`, the only module under test.
- Calls `runWithTimeout(command, args, options, timeoutMs)` with `{}` as the third argument, which looks like an options object.
- The calls are used synchronously (`expect(() => ...).toThrow`), so `runWithTimeout` blocks until the command finishes or the timeout fires.

## Notes
- The tests need a `node` binary on `PATH` and run real processes, so they are not mocked.
- The timeout test waits about 300 ms per call, roughly 600 ms in total.
- The `/Command failed/` text comes from the implementation's error. The test does not say whether that error is thrown by `runWithTimeout` itself or by an underlying process API.
