---
source: tests/unit/scripts/contracts/asyncapi-webhook-events.test.ts
source_sha256: b6680c22584471f52a6bbfa7f2d6c6e2562452937a9ca30044ae70066e015f83
context_sha256: e24a9d21dff0e0d0a9902933d228af5c97c6eb30fb669e1adfa871040c701dfc
generated_at: 2026-12-14T14:05:56.276535+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/contracts/asyncapi-webhook-events.test.ts

## Purpose
Unit tests for the AsyncAPI webhook-event helpers in `scripts/contracts/asyncapi-webhook-events`. They check that fragment discovery matches the modules on disk and that the aggregated event-name list is built correctly from those fragments.

## Key elements
- `describe('webhookEventFragments')` — asserts that the owning module directory of each returned fragment path (the second-to-last path segment), sorted, equals `modulesWith(MODULES_ROOT, 'asyncapi.webhooks.yaml')`. So every module that ships an `asyncapi.webhooks.yaml` is found, and no others.
- `describe('webhookEventNames')` — asserts that:
  - the leading names equal the `channels` keys of the first fragment, parsed with `yaml`, which confirms fragment order is preserved;
  - the list has no duplicates;
  - it contains `'note.published'`.

## Relationships
- `scripts/contracts/asyncapi-webhook-events.ts` — the code under test. The file imports `webhookEventFragments` (returns fragment file paths) and `webhookEventNames` (returns event names).
- `scripts/modules-on-disk.ts` — provides `MODULES_ROOT` and `modulesWith`. The first test uses them as an independent filesystem-based source of truth for which modules have a fragment.

## Notes
- The first test compares owner names after `toSorted()`, so it does not check the order of the fragments themselves. The second test is what relies on that order.
- The second test reads and parses the first fragment directly from disk and expects it to have a top-level `channels` object.
- The `'note.published'` assertion hard-codes a real event name, so it depends on actual fragment content.
- The owner derivation uses `split('/')`, so it assumes POSIX-style paths.
