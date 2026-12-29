---
source: scripts/docs/module-map.ts
source_sha256: a7b0377562a00d3fa2bc0c1a47158d399a014a9edc99206c96a89432574b4ff7
context_sha256: e5356b4ec644848b7eb96f6fa30a42607d582bfb8c376e0da39936415c7abc7d
generated_at: 2026-12-29T05:07:28.951869+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/module-map.ts

## Purpose
Builds the "module map" block of `docs/modules/start.md`: every module placed on its floor, followed by a "reach" table. It is pure (entries and edges in, string out), so a test can compare the output with hand-written entries, and `generate-module-graph.ts` writes the result to the docs. The HTML is complete without JavaScript. `ModuleMap.vue` only adds click behavior.

## Key elements
- `renderModuleMap(entries, edges)` is the only export. It takes the alphabetical catalogue (`CatalogEntry[]`) and a list of `[from, to]` import edges. It returns one Markdown string containing:
  - A `<ModuleMap>` wrapper holding a `<dl class="mm-floors">`. Each floor is one row, with a heading and hint taken from `FLOORS`.
  - A legend with one entry per subdomain kind that appears in `entries`, plus a "number: how many modules use it" entry.
  - A note line. It either says no module uses a floor above its own, or it lists each upward violation as `A (floor) uses B (floor)`.
  - A table with the columns `| | Reaches | Reached by |`. Rows are sorted by total degree (uses plus used-by), highest first. Empty cells show `—`.
- `chip(...)` (internal) renders one module as a `<button disabled>`. It carries `data-module`, `data-uses` and `data-used-by` attributes. It has a subdomain dot, a visually-hidden spoken description, and a used-by count badge when that count is above 0. It gets the `mm-up` class if the module goes up.
- `SUBDOMAINS` (internal) lists `core`, `supporting` and `generic` in legend order.
- The local `row(level, heading, hint)` helper renders one floor. Modules with no floor go in an `mm-unplaced` row labelled "No floor yet", which tells the reader to add a floor line to the module's `module.yaml`.

## Relationships
- `module-catalog.ts` supplies the `CatalogEntry` type (`name`, `floor`, `subdomain`). The doc comment refers to its `readCatalog` for the entry ordering.
- `module-descriptor.ts` supplies `FLOORS`, an ordered list of `{ floor, heading, hint }`. A module's level is its index in this list.
- `generate-module-graph.ts` calls the renderer and writes its output.
- `tests/unit/scripts/docs/module-map.test.ts` tests the renderer's output.

## Notes
- Level 0 is the top floor. An edge counts as "going up" when the source's level is greater than the target's. A module with no floor (level -1) is ignored at either end of an edge.
- The output has no blank lines inside the HTML block, because a blank line would end the HTML block for Markdown. The only blank line is the one before the table.
- `named()` indexes `FLOORS` with the module's level. It is only called on edges already confirmed as upward, so both ends have a floor.
- Chips are `disabled` in the static HTML, and the page script is what makes them clickable.
- Subdomains are told apart by dot fill, not by colour alone.
