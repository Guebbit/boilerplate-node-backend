---
source: src/modules/webhooks/domain/index.ts
source_sha256: f0569f96f34e7db3102e3e774ed2eebf9ab82736b60acd51af21b76691982a27
context_sha256: a4943d940ad4ede037ba1858ded955726c87c3db6084148e014421e226d233f5
generated_at: 2026-12-14T12:36:29.438786+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/domain/index.ts

## Purpose
Barrel file for the webhooks module's pure domain rules. It re-exports the contents of two files (`backoff` and `event-filter`) as a single flat namespace. The header comment says they are re-exported flat, not as namespaces, because with only two files a name collision is unlikely.

## Key elements
From `./backoff`:
- `WEBHOOK_RETRY_DELAYS_MS`: retry delay constant.
- `WEBHOOK_MAX_ATTEMPTS`: attempt-limit constant.
- `WEBHOOK_MAX_CONSECUTIVE_FAILURES`: consecutive-failure threshold constant.
- `WEBHOOK_MIN_FAILING_MS`: minimum-failing-duration constant.
- `nextRetryDelayMs`: retry delay computation.
- `nextAttemptAt`: next-attempt time computation.
- `shouldAutoDisable`: auto-disable decision.

From `./event-filter`:
- `matchesEventFilter`: event filter matching.
- `ALL_EVENTS`: constant for the all-events case.

The file doesn't show the signatures or exact semantics. Read the source files for those.

## Relationships
- **`src/modules/webhooks/domain/backoff.ts`** and **`src/modules/webhooks/domain/event-filter.ts`**: the only sources of the re-exported symbols. Their unit tests are `src/modules/webhooks/tests/unit/backoff.test.ts` and `src/modules/webhooks/tests/unit/event-filter.test.ts`.
- **`src/modules/webhooks/index.ts`** and the **`src/modules/webhooks/services/attempt.ts`**, **`src/modules/webhooks/services/catalog.ts`** and **`src/modules/webhooks/services/publish.ts`** files: neighbors in the dependency graph, so presumably consumers of this barrel. The file itself doesn't show which symbols each one uses.
- **`src/modules/webhooks/tests/integration/delivery.test.ts`** and **`tests/support/webhook-auto-disable.ts`**: also linked in the graph. The auto-disable support file likely relates to the `shouldAutoDisable` and failure-threshold exports.

## Notes
- The module is meant to hold only pure rules (no I/O). Its header points to `docs/understand/domain-layer.md#where-does-this-go` for guidance on what belongs in the domain layer.
- Because the exports are flat, a new export added to either file must have a name that doesn't clash with an existing one.
