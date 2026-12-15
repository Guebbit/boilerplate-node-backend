---
source: scripts/contracts/section-order.ts
source_sha256: 375f99e6559199c9a8c54682886c360e86c89f545398958600a2aceecda133f5
context_sha256: 7a7eaefed16c03fc27c6c5c8e45f49f8a860e0ddb3c7906a64d25ec26e83dd40
generated_at: 2026-12-14T10:04:24.807181+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/section-order.ts

## Purpose
Provides a pure function that decides the order in which a bundle lists its per-module sections. Keeping sections in their historical positions keeps bundle diffs small (and those of the PHP twin and the frontend). The preferred order is only a preference, not a registry, so nothing has to be kept in sync by hand.

## Key elements
- `orderSections(preferred, present): string[]`
  - `preferred`: the historical order. Entries for modules that don't exist are ignored.
  - `present`: every section that actually exists on disk.
  - Returns the preferred sections that exist, in preferred order, followed by every other present section in alphabetical order.

## Relationships
- The neighbors `asyncapi-bundles.ts`, `asyncapi-section-fragments.ts` and `authorization-assembly.ts` are bundling-related files in `scripts/contracts/`. The header comment says "each bundler passes" a preference list, so these are presumably the callers. The file itself does not import anything, so confirm the actual call sites there.
- `tests/unit/scripts/contracts/section-order.test.ts` is the unit test. The function is kept pure so a test can walk it.

## Notes
- A module that is not deployed (deleted, or never part of the tier) drops out silently.
- A module missing from the preferred list is appended alphabetically, so new modules need no edit here.
- The function has no side effects and no imports.
