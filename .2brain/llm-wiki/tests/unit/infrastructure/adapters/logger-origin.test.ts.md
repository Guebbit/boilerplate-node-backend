---
source: tests/unit/infrastructure/adapters/logger-origin.test.ts
source_sha256: 0a491cc6e96e06437216f20c4d0f8c89f884349c94abb3c1627551c5565b367f
context_sha256: d7762dbd6bbf8f62f813f3ec9baa0597b3773da5b811b36632daa4be31f4face
generated_at: 2026-12-14T13:41:14.084089+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/logger-origin.test.ts

## Purpose
Unit test that checks both real loggers (`logger` and `auditLogger`) include the host name next to the process id in every JSON log line, using OpenTelemetry field names (`host.name`, `process.pid`). This lets you tell which of several copies of the service behind a load balancer wrote a given line. The file's header references `docs/operate/winston.md#field-names-in-the-log-line`.

## Key elements
- `describe('origin fields on the real loggers')`: the single test suite.
- `it.each([['logger', logger], ['auditLogger', auditLogger]])`: runs the same check against each logger.
- Test body:
  - Spies on `winston.transports.Console.prototype.log` with a no-op implementation, so nothing prints and the record is captured.
  - Calls `target.info('origin check')`.
  - Awaits `setImmediate`, because winston passes the record to its transports on a later tick.
  - Reads the first captured call's record and restores the spy.
  - Parses the finished line from `info[Symbol.for('message')]`. This is the string a log collector would read.
  - Asserts the parsed JSON matches `{ 'host.name': hostname(), 'process.pid': process.pid }`. `hostname()` comes from `node:os`.

## Relationships
- Imports `logger` and `auditLogger` from `@infrastructure/adapters/logger` (`src/infrastructure/adapters/logger.ts`). These are the real instances, not mocks. The test depends on that module formatting output as JSON with the origin fields and on its loggers using winston's Console transport.

## Notes
- Only the Console transport's `log` method is stubbed. The loggers' formatting pipeline runs for real, so the test checks the final serialized line rather than the raw log call.
- The test reads the first call (`mock.calls[0]`). If a logger emitted something else to the Console transport beforehand, the test would inspect that record instead.
- `toMatchObject` is used, so other fields in the line are allowed.
