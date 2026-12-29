---
source: scripts/docs/marker-block.ts
source_sha256: 386fe252cc6573c039ddd994fc906f279ea0935783e43d8418a183886c1b7fda
context_sha256: 3496984ecafa4c34350b29ad234055d3729c3658e9acdecf4ac912b296fa7cfa
generated_at: 2026-12-29T05:53:24.768896+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/marker-block.ts

## Purpose
Shared write-or-report logic for doc generators that keep a generated block between `<!-- name:start -->` / `<!-- name:end -->` markers inside an otherwise hand-written page. It centralizes marker replacement, prettier formatting, and drift checking so each generator doesn't reimplement them.

## Key elements
- `MarkerBlock` (interface): one generated block, with `start` and `end` marker lines and the `body` to put between them.
- `MarkerPageOptions` (interface): the inputs for one page. These are `file` (absolute path), `root` (used for relative log paths), `blocks`, `label` (log prefix), `checkOnly`, and `driftSubject` (what the page drifted from, used in the failure message).
- `applyMarkerBlocks(options)` (async): replaces each block's content in order, formats the result, then compares it to the original. It returns an exit code (`Promise<number>`).

## Relationships
- Called by the doc generators `generate-audit-actions.ts`, `generate-dependency-map.ts`, `generate-jobs.ts`, `generate-module-graph.ts`, `generate-rate-limit-budgets.ts` and `generate-role-matrix.ts`. Each passes its own markers, body, label and `checkOnly` flag.
- Uses `prettier` (`format`, `resolveConfig`) with the page's own config.
- The `checkOnly` mode is what `complete` runs. The failure message tells the user to run `npm run regenerate`.
- `src/modules/users/tests/integration/unverified.test.ts` is listed as a graph neighbor. Nothing in this file shows a direct interaction with it.

## Notes
- Each block is replaced independently. Text outside the marker pairs, including hand-written text between two blocks, is left untouched.
- Output is formatted with prettier before the comparison or write. This stops `prettier --check` over `docs/` from demanding different bytes than the generator produces.
- Exit code is 0 when the page is clean or was updated. It is 1 when a marker is missing, or when `checkOnly` finds the page out of date.
- The block body is wrapped in blank lines (`\n\n${body}\n\n`) between the markers.
- Markers are found with `indexOf` on the whole page, so the first occurrence of each is used. The end marker isn't checked to come after the start marker, only that both exist.
- In write mode the file is only written when the formatted result differs from the original, and `[label] <path> updated.` is logged.
