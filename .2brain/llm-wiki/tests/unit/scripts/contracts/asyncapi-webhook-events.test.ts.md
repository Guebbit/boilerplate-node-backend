---
source: tests/unit/scripts/contracts/asyncapi-webhook-events.test.ts
source_sha256: b6680c22584471f52a6bbfa7f2d6c6e2562452937a9ca30044ae70066e015f83
context_sha256: e24a9d21dff0e0d0a9902933d228af5c97c6eb30fb669e1adfa871040c701dfc
generated_at: 2026-12-14T09:20:25.471606+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/contracts/asyncapi-webhook-events.test.ts

## Purpose
Unit tests for the helpers in `scripts/contracts/asyncapi-webhook-events.ts`. They check that webhook event fragments are discovered for every module that ships one, and that the aggregated event-name list is well formed.

## Key elements
- **`webhookEventFragments` test**: takes the parent directory name of each returned fragment path (`file.split('/').at(-2)`), sorts the names, and expects them to equal `modulesWith(MODULES_ROOT, 'asyncapi.webhooks.yaml')`. This shows that every module with an `asyncapi.webhooks.yaml` is found.
- **`webhookEventNames` test**: reads the first fragment with `yaml`'s `parse` and takes the keys of its `channels`. It then asserts three things:
  - The first N names returned by `webhookEventNames()` equal those channels, in the same order.
  - There are no duplicate names.
  - The list contains `note.published`.

## Relationships
- `scripts/contracts/asyncapi-webhook-events.ts`: the module under test. It supplies `webhookEventFragments` and `webhookEventNames`.
- `scripts/modules-on-disk.ts`: supplies `MODULES_ROOT` and `modulesWith`. The test uses them as an independent, filesystem-based list of modules that have a webhook fragment file, to compare against the fragment list.

## Notes
- The fragment test sorts its results with `toSorted()` before comparing. This means it assumes `modulesWith` returns sorted names. It does not check fragment ordering.
- The ordering assertion in the names test only covers the first fragment, so the order of later fragments is not tested.
- `note.published` is hardcoded, so the test needs a fragment that declares that channel.
