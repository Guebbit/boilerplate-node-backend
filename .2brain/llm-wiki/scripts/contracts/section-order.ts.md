---
source: scripts/contracts/section-order.ts
source_sha256: 375f99e6559199c9a8c54682886c360e86c89f545398958600a2aceecda133f5
context_sha256: 7a7eaefed16c03fc27c6c5c8e45f49f8a860e0ddb3c7906a64d25ec26e83dd40
generated_at: 2026-12-14T07:14:44.883931+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/section-order.ts

## Purpose
Provides a pure function that decides the order in which a bundle lists its per-module sections. Keeping sections in their historical positions keeps bundle diffs small (and the PHP twin's and the frontend's). The preferred order is only a preference, not a registry, so nothing needs to be kept in sync by hand.

## Key elements
- `orderSections(preferred, present)`: returns a `string[]`.
  - It first takes the `preferred` entries that also appear in `present`, in preferred order.
  - It then appends every `present` section not in `preferred`, sorted alphabetically (`toSorted()`).
  - Preferred entries for modules that don't exist are dropped. Modules the list has never heard of are appended at the end.

## Relationships
- Its neighbors are `scripts/contracts/asyncapi-bundles.ts`, `asyncapi-section-fragments.ts` and `authorization-assembly.ts`. They are in its dependency graph and are presumably the bundlers that supply a `preferred` list. The file itself imports nothing, so the exact call sites are not visible here.
- `tests/unit/scripts/contracts/section-order.test.ts` tests it. The file is kept pure so a test can walk it.

## Notes
- `preferred` is never validated against `present`. A stale or misspelled entry silently disappears instead of raising an error.
- Duplicates in `preferred` are not removed. If a `preferred` name is repeated and exists in `present`, it appears twice in the output.
- The alphabetical sort applies only to the extras. The `known` part keeps the order of `preferred`.
