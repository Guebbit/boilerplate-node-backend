---
source: scripts/docs/module-map.ts
source_sha256: a7b0377562a00d3fa2bc0c1a47158d399a014a9edc99206c96a89432574b4ff7
context_sha256: e5356b4ec644848b7eb96f6fa30a42607d582bfb8c376e0da39936415c7abc7d
generated_at: 2026-12-29T05:53:51.868997+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/module-map.ts

## Purpose
Renders the "module map" section of `docs/modules/start.md`: every module placed on its architectural floor, followed by a "reach" table. The renderer is pure (entries and edges in, string out) so a test can compare its output to hand-written entries. `generate-module-graph.ts` does the writing. The HTML is complete without JavaScript, and `ModuleMap.vue` only adds click behaviour.

## Key elements
- `renderModuleMap(entries, edges)` is the only export. It takes the alphabetical catalogue (`CatalogEntry[]`) and a list of `[from, to]` import edges. It returns one Markdown string containing:
  - a `<ModuleMap>` block with a `<dl class="mm-floors">`, one row per floor;
  - a legend;
  - a note listing upward-going imports, or a message saying there are none;
  - a Markdown table with the columns `| | Reaches | Reached by |`.
- `chip(...)` (private) renders one module as a disabled `<button class="mm-chip">`.
  - Its `data-module`, `data-uses` and `data-used-by` attributes carry the module name and its neighbours.
  - It has a subdomain dot, a visually-hidden spoken description, and a "used by" count badge when that count is above zero.
  - It gets the `mm-up` class if the module imports from a floor above its own.
- `SUBDOMAINS` (`core`, `supporting`, `generic`) sets the legend order. Only subdomains that appear in `entries` are shown.
- `row(level, heading, hint)` (inner function) builds one floor's `<div>`. Empty floors are skipped. Level `-1` is rendered as the "No floor yet" row with the hint "add a floor line to its module.yaml".

## Relationships
- `module-catalog.ts` provides the `CatalogEntry` type (`name`, `subdomain`, `floor`). The `entries` parameter is documented as coming from `readCatalog`.
- `module-descriptor.ts` provides `FLOORS`, an ordered list of `{ floor, heading, hint }`. Index in this list is the module's level.
- `generate-module-graph.ts` calls this function and writes the result into the docs.
- `tests/unit/scripts/docs/module-map.test.ts` tests the output against hand-written entries.

## Notes
- Level 0 is the top floor. An edge counts as "going up" when the importer's level number is greater than the target's. A module with no floor (level `-1`) is never judged, whether it is the importer or the target.
- The output must not contain blank lines inside the HTML block. A blank line would end the HTML block for Markdown. The one deliberate blank line separates the block from the table.
- The table is sorted by total degree (`uses + usedBy`), highest first. Empty cells show `—`.
- `named()` indexes `FLOORS[levels.get(name) ?? -1]`. It is only called for modules that are targets of upward edges, which always have a valid floor.
- Edge endpoints are matched against `entry.name`. An edge to a name that is not in `entries` still counts in `usedBy` of its source's `uses` list, but it gets no level.
