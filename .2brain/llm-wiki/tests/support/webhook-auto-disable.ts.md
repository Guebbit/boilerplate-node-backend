---
source: tests/support/webhook-auto-disable.ts
source_sha256: a81c8767ea2560f17febf302e8d3dfb1b52c847718c515e38a5f3ee7541f3df8
context_sha256: 71fdbfc8653bedc2d410c0d6ca4c0e5996b9f70f1da84b16c2f25a95f8116332
generated_at: 2026-12-14T13:34:12.650715+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/webhook-auto-disable.ts

## Purpose
Test fixture that builds the state the webhook retry sweep needs in order to auto-disable a subscription. That state is a failure streak one short of the limit and a pending delivery on its final attempt. The core half of the retry-job test (the subscription is disabled) and the shop half (staff are notified) both use it.

## Key elements
- `armAutoDisable()` is the only export. It is async and returns the new subscription's id as a string. It does two things:
  - It creates a subscription for `TEST_TENANT_ID` with these values:
    - url `https://example.invalid/hook`
    - event types `['*']`
    - `consecutiveFailures` of `WEBHOOK_MAX_CONSECUTIVE_FAILURES - 1`
    - `failingSince` set to `WEBHOOK_MIN_FAILING_MS + 60_000` ms in the past, so the streak is already old enough
    - one secret from `mintRingSecret()`
  - It creates a pending delivery for that subscription with these values:
    - event `evt_last` of type `order.paid`
    - payload `{ orderId: 'order_1' }`
    - `attempt` equal to `WEBHOOK_MAX_ATTEMPTS`
    - `nextAttemptAt` 1 second in the past, so it is already due

  The next failed send therefore exhausts the delivery chain and trips auto-disable.

## Relationships
- `src/modules/webhooks/repository.ts`: supplies the subscription and delivery repositories this fixture uses to insert its records.
- `src/modules/webhooks/secrets.ts`: `mintRingSecret()` supplies the secret entry for the subscription.
- `src/modules/webhooks/domain/index.ts`: supplies the thresholds `WEBHOOK_MAX_ATTEMPTS`, `WEBHOOK_MAX_CONSECUTIVE_FAILURES` and `WEBHOOK_MIN_FAILING_MS`, so the fixture follows the production limits.
- `tests/support/callers.ts` (imported as `@tests/callers`): provides `TEST_TENANT_ID`.
- `tests/integration/ops-webhook-retry-job.test.ts`: the consumer. It uses the fixture for both halves of the retry-job test.

## Notes
- The fixture only seeds data. The test must still run the sweep and make the send fail.
- The URL uses the reserved `.invalid` TLD, so it can never resolve to a real host.
