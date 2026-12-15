---
source: tests/unit/scripts/contracts/run-with-timeout.test.ts
source_sha256: 3fb509edaa9662cb4be1a369748e353d31a35ad6e06d8c4efc7467b21fa9b66b
context_sha256: fb89aeef9e7fceb1b6fbd9b61574032862e142ebfd63fd609752ae6102ac8030
generated_at: 2026-12-14T14:09:21.879010+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/contracts/run-with-timeout.test.ts

## Purpose
Unit tests for `runWithTimeout` from `scripts/contracts/run-with-timeout.ts`. They check that a hung child command is killed and reported with a timeout-specific error, and that other command failures pass through as ordinary errors.

## Key elements
- `describe('runWithTimeout')` has two tests, both of which spawn a real `node` process via `runWithTimeout(command, args, options, timeoutMs)`.
- **Timeout test**: runs `node -e 'setInterval(() => {}, 1000)'`, which never exits, with a 300 ms timeout. It asserts that the call throws `CommandTimeoutError`. It also asserts that the message matches `/node -e setInterval.*300 ms/`, so the message names the command and the timeout.
- **Non-timeout test**: runs `node -e 'process.exit(3)'` with a 10 000 ms timeout. It asserts that the thrown error matches `/Command failed/`. The test title says the error is rethrown "untouched", and the assertion only checks the message.

## Relationships
- Imports `CommandTimeoutError` and `runWithTimeout` from `scripts/contracts/run-with-timeout.ts`, which is the only module under test. The calls are synchronous: the tests use `expect(() => ...).toThrow`, with no async handling.

## Notes
- The tests use a real subprocess, so the timeout test takes about 300 ms per call. It calls `runWithTimeout` twice, so the process is spawned and killed twice.
- The tests depend on `node` being on the PATH.
- The `/Command failed/` message format is not defined in this file. The test relies on the underlying implementation or the child process error to produce it.
