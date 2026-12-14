---
source: tests/unit/app/workers.test.ts
source_sha256: 52eaea25c9a30e618403cdb7f5e0b12f163804f208e8ac85c993a3b376135202
context_sha256: 28622ec884e60b0009d301d8ce2bf976430a8344e548759a6f00503a4430d805
generated_at: 2026-12-14T08:55:03.847371+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/app/workers.test.ts

## Purpose
Unit tests for `registerWorkers`. They check which queue consumers a worker binds for each role (`standard` or `heavy`), and that the held-job drain starts for the same role only after those bindings have settled. `worker` and `worker-heavy` run the same image, and the file's header comment says this function is the only place the role takes effect.

## Key elements
- **`bound` / `boundAtDrain`**: `bound` records queue names in the order each consumer binding resolves. `boundAtDrain` is a snapshot of `bound` taken when the drain starts.
- **Queue adapter mock** (`@infrastructure/adapters/queue`): `isQueueEnabled` always returns `true`. `consumeFromQueue` pushes its queue name into `bound` asynchronously, on promise resolution. `EMAIL_URGENT_QUEUE` is `worker.email.urgent`.
- **`startJobDrain` mock** (`@infrastructure/adapters/job-drain`): takes the `boundAtDrain` snapshot, then delegates to a `jest.fn()` spy.
- **Worker module mocks**: the email worker supplies `worker.email.send`. The image worker supplies `worker.image.digest` and `registerImageWritebackResolver`.
- **`enabledModules` mock** (`src/modules`): `webhooks` has an `external` consumer on `worker.webhook.deliver`. `account` has a `heavy` consumer on `worker.account.export`.
- **Test cases**:
  - The `standard` role binds email send, urgent email and webhook deliver.
  - The `heavy` role binds exactly image digest and account export.
  - An `it.each` over both roles checks that `startJobDrain` is called once, with the role as its second argument. It also checks that every expected queue was already bound when the drain started.

## Relationships
- **`src/app/workers.ts`**: the module under test. It is imported after the mocks are declared so that it picks up the mocked adapters and modules.
- **`tests/support/environment.ts`**: provides `setEnvironment`, imported via the `@tests/environment` alias. Each test uses it to set `NODE_WORKER_ROLE` to `standard` or `heavy`.

## Notes
- The mocked `consumeFromQueue` resolves on a later microtask. A drain started before the bindings settled would therefore see an incomplete `boundAtDrain`, and the ordering test would fail.
- `bound`, `boundAtDrain` and the drain spy are reset in `beforeEach`.
- Assertions on `bound` use `toSorted()`, so the order in which bindings resolve is not asserted.
- The `kind` values `external` and `heavy` on the mocked module consumers appear to drive role-based filtering. The test only checks the resulting bindings, so the filtering rule itself is defined in `src/app/workers.ts`.
