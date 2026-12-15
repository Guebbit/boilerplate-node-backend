---
source: src/modules/webhooks/tests/unit/event-filter.test.ts
source_sha256: 215d0db70aa8916f4b459b65707778fb1829013d6a3ea98a16c2686f1659d7d1
context_sha256: a03d0c8a8cf9f98593c71d6efc52db26bda81accf8b628acc968da09755d91b5
generated_at: 2026-12-14T12:44:47.335991+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/tests/unit/event-filter.test.ts

## Purpose
Unit tests for the `matchesEventFilter` rule, which decides whether an event name is covered by a webhook's event filter. The rule itself lives in `src/modules/webhooks/domain/event-filter.ts`. This file pins down its exact-match, wildcard, and empty-filter behavior.

## Key elements
- `describe('matchesEventFilter')` is the single test suite. It has four cases:
  - **Exact match:** `'order.paid'` against `['order.paid', 'order.shipped']` returns `true`.
  - **Absent name:** `'order.canceled'` against the same filter returns `false`.
  - **Wildcard:** a filter containing `ALL_EVENTS` matches any name. The test uses `'payment.failed'` and `'anything.at-all'`.
  - **Empty filter:** `[]` returns `false`.

## Relationships
- Imports `matchesEventFilter` and `ALL_EVENTS` from `@modules/webhooks/domain`. This resolves to the domain barrel, `src/modules/webhooks/domain/index.ts`, not the implementation file directly.
- Tests the implementation in `src/modules/webhooks/domain/event-filter.ts`, which the header comment points to. The barrel presumably re-exports it from there.

## Notes
- The tests reach the code through the public domain barrel, so they also depend on `matchesEventFilter` and `ALL_EVENTS` staying exported from `src/modules/webhooks/domain/index.ts`.
- `ALL_EVENTS` is used as an opaque constant, and its literal value is never asserted.
- The tests cover only exact names and the wildcard. They don't show any prefix or glob matching, such as `order.*`.
