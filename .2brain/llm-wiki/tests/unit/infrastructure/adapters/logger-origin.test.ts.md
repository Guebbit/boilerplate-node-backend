---
source: tests/unit/infrastructure/adapters/logger-origin.test.ts
source_sha256: 0a491cc6e96e06437216f20c4d0f8c89f884349c94abb3c1627551c5565b367f
context_sha256: d7762dbd6bbf8f62f813f3ec9baa0597b3773da5b811b36632daa4be31f4face
generated_at: 2026-12-14T08:59:18.800106+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/logger-origin.test.ts

## Purpose
Unit test verifying that both the application `logger` and the `auditLogger` stamp each log line with the host name next to the process id, using OpenTelemetry field names (`host.name`, `process.pid`). This lets a log reader tell which of several instances (for example, behind a load balancer) produced a line. It references `docs/operate/winston.md#field-names-in-the-log-line`.

## Key elements
- `describe('origin fields on the real loggers')`: the single test suite. It exercises the real exported loggers, not mocks of them.
- `it.each([['logger', logger], ['auditLogger', auditLogger]])`: runs the same check once per logger.
- Console transport spy: `jest.spyOn(winston.transports.Console.prototype, 'log')` with a no-op implementation captures what the transport receives, and nothing is written to the console.
- Assertion: the captured record's `Symbol.for('message')` value (the finished line) is parsed as JSON. The test expects it to contain `'host.name': hostname()` (from `node:os`) and `'process.pid': process.pid`.

## Relationships
- Imports `logger` and `auditLogger` from `@infrastructure/adapters/logger` (`src/infrastructure/adapters/logger.ts`). These are the code under test. The test depends on both writing JSON lines to a winston Console transport with the origin fields included.
- Imports `winston` directly only to spy on the Console transport prototype.

## Notes
- The test awaits `setImmediate` after `target.info(...)`, because winston passes the record to its transports on a later tick.
- It reads `consoleLog.mock.calls[0]?.[0]`, the first call only, and calls `mockRestore()` right after capturing it. The restore is not in a `finally` block or `afterEach`, so a failure before that line would leave the spy in place.
- The assertion uses `toMatchObject`, so other fields in the line are ignored.
- Uses the global Jest `describe`/`it`/`expect`/`jest`, which are not imported.
