---
source: tests/unit/infrastructure/adapters/job-dispatch.test.ts
source_sha256: a04fdcb27353b838c933bd6ca2d2e7245be02e0cd81cee8865860e4b4547ad00
context_sha256: 6278885cbd8483c21c50881c2dfbea510b2fe757241acb372faebe2da65b425b
generated_at: 2026-12-14T08:59:00.907653+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/job-dispatch.test.ts

## Purpose
Unit tests for `dispatchJob`, which decides where a job goes when the broker answers, is down, or is not configured. The result (`published`, `held`, or `inline`) tells a producer whether to run the work itself. A wrong `inline` would put heavy work back on a request thread during an outage, and a wrong `held` would lose a job that nothing will drain.

## Key elements
- `publishToQueueMock` / `isQueueEnabledMock`: stand-ins for `publishToQueue` and `isQueueEnabled`, which are mocked from `@infrastructure/adapters/queue`.
- `holdJobMock`: stand-in for `holdJob(channel, payload)` from `@infrastructure/persistence/job-store`. It resolves by default in `beforeEach`.
- `loggerMock`: object with `info`, `debug`, `warn` and `error` mocks. It is exposed through a getter on the mocked `@infrastructure/adapters/logger`.
- `JOB`: fixture `{ queue: 'worker.email.send', payload: { to: 'a@example.com' } }`.
- `beforeEach`: calls `jest.clearAllMocks()` and then re-arms `holdJobMock` to resolve.
- Test cases in `describe('dispatchJob')`:
  - The broker confirms (publish resolves `true`): returns `'published'` and calls `holdJob` zero times.
  - The publish returns `false` and the queue is enabled: returns `'held'`, and `holdJob` is called with `('worker.email.send', { to: 'a@example.com' })`.
  - The publish returns `false` and the queue is not enabled: returns `'inline'` and holds nothing.
  - The publish returns `false`, the queue is enabled, and `holdJob` rejects (`mongo down`): returns `'inline'`, and `logger.error` is called with an object containing `queue: 'worker.email.send'`.

## Relationships
- Tests `dispatchJob` in `src/infrastructure/adapters/job-dispatch.ts`, which it imports through the `@infrastructure/adapters/job-dispatch` alias.
- Replaces the queue adapter, job store and logger modules with mocks, so no real broker, store or logger is used.

## Notes
- The logger mock uses a getter because `jest.mock` is hoisted above the `const loggerMock` declaration. The getter reads `loggerMock` only when a case runs.
- The queue and store mocks wrap their mock functions in arrow functions. This defers the lookup to call time, for the same hoisting reason.
- `isQueueEnabledMock` is not set in the `published` case. It is set in the other three cases.
