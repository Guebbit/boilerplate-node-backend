---
source: tests/unit/infrastructure/adapters/job-dispatch.test.ts
source_sha256: a04fdcb27353b838c933bd6ca2d2e7245be02e0cd81cee8865860e4b4547ad00
context_sha256: 6278885cbd8483c21c50881c2dfbea510b2fe757241acb372faebe2da65b425b
generated_at: 2026-12-14T13:40:55.857909+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/job-dispatch.test.ts

## Purpose
Unit tests for `dispatchJob`, which decides where a job goes: the broker, the fallback store, or back to the caller to run inline. The test file explains the stakes. A wrong `inline` puts heavy work (such as an image decode) back on a request thread during an outage. A wrong `held` loses a job that nothing will drain.

## Key elements
- **`publishToQueueMock`**: stands in for the queue adapter's `publishToQueue`. Each case sets what it resolves to.
- **`isQueueEnabledMock`**: stands in for `isQueueEnabled`, which reports whether a broker is configured.
- **`holdJobMock`**: stands in for `holdJob(channel, payload)` from the job store. `beforeEach` makes it resolve to `undefined` by default.
- **`loggerMock`**: an object with `info`, `debug`, `warn` and `error` mocks. It is exposed through a getter in the `jest.mock` factory. `jest.mock` is hoisted above the `const`, so the getter reads the value only when a case runs.
- **`JOB`**: the fixture `{ queue: 'worker.email.send', payload: { to: 'a@example.com' } }`.
- **Test cases** (all in `describe('dispatchJob')`):
  - The broker confirms (`publishToQueue` resolves `true`): the result is `'published'` and `holdJob` is not called.
  - The broker is down but configured (publish `false`, enabled `true`): the result is `'held'`, and `holdJob` is called with the job's queue name as the channel and its payload.
  - No broker is configured (publish `false`, enabled `false`): the result is `'inline'` and nothing is held.
  - The broker is configured but `holdJob` rejects (`'mongo down'`): the result is `'inline'`, and `logger.error` is called with an object containing `queue: 'worker.email.send'`.

## Relationships
- Tests `dispatchJob` from `src/infrastructure/adapters/job-dispatch.ts`, imported through the `@infrastructure/adapters/job-dispatch` alias.
- Mocks the module's collaborators: `@infrastructure/adapters/queue`, `@infrastructure/persistence/job-store` and `@infrastructure/adapters/logger`. No real broker, store or logger is used.

## Notes
- `jest.clearAllMocks()` runs before each case. Mock return values set in one case therefore don't carry into the next.
- Each case sets `isQueueEnabledMock` only when it matters. The `published` case never sets it.
