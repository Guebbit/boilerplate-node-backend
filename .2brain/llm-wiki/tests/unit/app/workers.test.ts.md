---
source: tests/unit/app/workers.test.ts
source_sha256: 52eaea25c9a30e618403cdb7f5e0b12f163804f208e8ac85c993a3b376135202
context_sha256: 28622ec884e60b0009d301d8ce2bf976430a8344e548759a6f00503a4430d805
generated_at: 2026-12-14T13:36:35.021277+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/app/workers.test.ts

## Purpose
Unit tests for `registerWorkers` in `src/app/workers.ts`. They check which queue consumers a worker binds for its role (`standard` or `heavy`) and that the held-job drain is started for that same role, after the bindings have resolved. The file header notes that `worker` and `worker-heavy` run the same image, so the role is the only thing that differs between them.

## Key elements
- **`bound`**: records each queue name as the mocked `consumeFromQueue` resolves it.
- **`boundAtDrain`**: a snapshot of `bound` taken when `startJobDrain` is called. It lets the tests check ordering.
- **Mocked `@infrastructure/adapters/queue`**: `isQueueEnabled` returns `true`. `EMAIL_URGENT_QUEUE` is `worker.email.urgent`. `consumeFromQueue` pushes the queue name asynchronously, on a microtask.
- **Mocked `@infrastructure/adapters/job-drain`**: its `startJobDrain` takes the `boundAtDrain` snapshot and then delegates to the `startJobDrain` jest mock.
- **Mocked email and image workers**: queues `worker.email.send` and `worker.image.digest`, with stub handlers.
- **Mocked `../../../src/modules`**: `enabledModules` contains a `webhooks` module with an `external` consumer on `worker.webhook.deliver`. It also contains an `account` module with a `heavy` consumer on `worker.account.export`.
- **`beforeEach`**: clears `bound`, resets `boundAtDrain`, and clears the `startJobDrain` mock.
- **Test cases**:
  - The `standard` role binds email send, email urgent and webhook deliver.
  - The `heavy` role binds only image digest and account export.
  - For each role, the drain runs exactly once, with the role as the second call argument, and only after all of that role's consumers are bound.

## Relationships
- **`src/app/workers.ts`**: the code under test. `registerWorkers` is imported from `@app/workers` after all the mocks are declared.
- **`tests/support/environment.ts`**: provides `setEnvironment`, imported through the `@tests/environment` alias. The tests use it to set `NODE_WORKER_ROLE` to `standard` or `heavy`.

## Notes
- The `jest.mock` calls come before the `registerWorkers` import, and the tests rely on that order.
- The queue mock resolves each binding asynchronously on purpose. If the drain started before the bindings settled, `boundAtDrain` would hold a short list and the ordering test would fail.
- Results are compared with `toSorted()`, so binding order does not matter. Only the set of queues does.
