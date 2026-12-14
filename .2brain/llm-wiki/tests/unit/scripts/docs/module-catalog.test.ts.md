---
source: tests/unit/scripts/docs/module-catalog.test.ts
source_sha256: 6221eea3175a5ffb27306f0c94c20fb234c379f37c67d64c329f1a27a7466745
context_sha256: b9929900bafb4bf143213fbd8e2fa3a2ede3ff4a9ceffdb6ab397cf8c30038c2
generated_at: 2026-12-14T09:25:33.253333+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/docs/module-catalog.test.ts

## Purpose
Unit tests for the module-catalogue helpers in `scripts/docs/module-catalog.ts`. They check how a list of catalogue entries is rendered into a Markdown module list, into a docs sidebar structure, and how a docs page is assigned to an owning module. The file carries a `citation-fixture` comment saying its `docs/…` strings are checker inputs, not citations.

## Key elements
- `entry(over)` — test helper that builds a `CatalogEntry`. Defaults are `tier: 'core'`, `subdomain: 'generic'`, a generated `"<name> summary."` and no pages. Only `name` is required.
- `CATALOGUE` — fixture with four modules: `orders` and `cart` (tier `shop`), `feedback` (core), and `account` (core, with one deeper page whose stem is `account-sessions`, titled "Sessions").
- `describe('renderModuleList')` covers three behaviours:
  - The core group comes before the "Demo shop" group, and each module sits under its own group.
  - Modules within a group are sorted alphabetically. Each line is a bullet with the module name linked, an em dash, the summary, and a "Deeper:" list of links to its extra pages (for `account`, a link titled "Sessions").
  - A tier with no modules is omitted, so no empty "Demo shop" heading appears.
- `describe('moduleSidebar')` covers three behaviours:
  - The top-level sections are `Overview`, `Core` and `Demo shop`, in that order.
  - A module's deeper pages are nested under it as `items`. Links look like `/modules/account` and `/modules/account-sessions`.
  - A module with no deeper pages has no `items` key.
- `describe('pageOwner')` covers two behaviours:
  - A page is owned by the longest module name it starts with. `shop-tasks-notices` goes to `shop-tasks` and `shop-hours` goes to `shop`.
  - A module's own page (`shop-tasks`) and a page that matches no module (`start`) have no owner; the tests assert the result with `toBeUndefined()`.

## Relationships
- Imports `moduleSidebar`, `pageOwner`, `renderModuleList` and the `CatalogEntry` type from `scripts/docs/module-catalog.ts`. That file is the only code under test.
- `tests/unit/scripts/ops/reencrypt.test.ts` is a graph neighbour. This file does not import it or share code with it.

## Notes
- The tests assert on string positions with `indexOf` and on exact sidebar shapes, so changes to the rendered heading text (`### Core`, `### Demo shop`) or the link format will break them.
- The `shop` tier exists in the tests as the optional "demo shop". The omission test filters to core entries to simulate a stripped shop.
