---
source: tests/integration/ops-webhook-retry-job.test.ts
source_sha256: 30d77f54c995ddbe99bc3bc1f6a791076fe29aaf5f10caf4ea6d6434acd805fe
context_sha256: e8255737fbd4668529d36b3ce694a123aece41d1077489b709eb7655056b6e4e
generated_at: 2026-12-14T13:13:14.699491+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/ops-webhook-retry-job.test.ts

## Purpose
Integration test that runs the webhook retry sweep the way `npm run job` does. The test registers nothing itself. It relies only on what `prepareJob` installs and what `runJobWork` settles. With no broker, the sweep sends deliveries inline. It auto-disables a subscription whose retry chain is exhausted.

## Key elements
- **`jest.mock` of `@infrastructure/adapters/queue`**: keeps the real module but overrides `publishToQueue` to resolve `false`. This simulates "no broker", so the sweep sends the row itself.
- **`jest.mock` of `@modules/webhooks/transport/webhook-delivery`**: keeps the real module but overrides `deliverWebhook` to always resolve `{ success: false, durationMs: 5, error: 'HTTP 500' }`. The subscriber endpoint therefore always fails.
- **`setupTestDb()`**: sets up the test database.
- **`beforeEach` / `afterEach` → `resetDomainEvents()`**: clears event listeners, so only the runner's own preparation can wire them.
- **Test "auto-disables a subscription whose last chain failed"**:
  1. Takes the first job from `webhooksJobs`.
  2. Calls `armAutoDisable()` to get a `subscriptionId`.
  3. Calls `prepareJob()`, then `runJobWork(job)`.
  4. Loads the subscription with `webhookSubscriptionRepository.findById`.
  5. Asserts that `autoDisabledAt` is a `Date`.

## Relationships
- `scripts/ops/prepare-job.ts`: supplies `prepareJob` and `runJobWork`, the job-runner entry points under test.
- `src/modules/webhooks/jobs.ts`: exports `webhooksJobs`. The test runs its first entry.
- `src/modules/webhooks/repository.ts`: exports `webhookSubscriptionRepository`, used to read the subscription back and check `autoDisabledAt`.
- `src/kernel/events.ts`: exports `resetDomainEvents`, used to clear listeners around each test.
- `tests/support/setup-test-db.ts`: provides `setupTestDb`.
- `tests/support/webhook-auto-disable.ts`: provides `armAutoDisable`, which creates the subscription state the test needs. The file doesn't show how it does so.

## Notes
- The test depends on `webhooksJobs[0]` being the retry sweep. It destructures the first element and doesn't look the job up by name.
- Listeners are deliberately reset before the test. Auto-disable only works if `prepareJob` wires the listeners, so the test checks that wiring.
