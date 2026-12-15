---
source: tests/unit/scripts/docs/module-catalog.test.ts
source_sha256: 6221eea3175a5ffb27306f0c94c20fb234c379f37c67d64c329f1a27a7466745
context_sha256: b9929900bafb4bf143213fbd8e2fa3a2ede3ff4a9ceffdb6ab397cf8c30038c2
generated_at: 2026-12-14T14:10:57.243857+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/docs/module-catalog.test.ts

## Purpose
Unit tests for the module-catalogue helpers in `scripts/docs/module-catalog.ts`. They check how a list of catalogue entries is rendered into a Markdown module list, how it becomes a sidebar structure, and how a doc page is assigned to an owning module.

## Key elements
- **`entry(over)`**: Test helper. It builds a `CatalogEntry` with defaults (`tier: 'core'`, `subdomain: 'generic'`, a generated summary, no pages). Only `name` is required.
- **`CATALOGUE`**: Fixture of four entries: `orders` and `cart` (tier `shop`), `feedback`, and `account` (core, with one deeper page `account-sessions` titled "Sessions").
- **`renderModuleList` tests**:
  - The `### Core` group comes before `### Demo shop`.
  - Modules are sorted alphabetically within a group.
  - Each line has the form ``- [`account`](./account.md) — account summary. Deeper: [Sessions](./account-sessions.md).``
  - A tier with no modules is omitted, so no empty "Demo shop" heading appears.
- **`moduleSidebar` tests**:
  - The top-level section texts are `Overview`, `Core`, `Demo shop`.
  - A module with deeper pages nests them as `items` (links like `/modules/account-sessions`).
  - A module without deeper pages has no `items` key.
- **`pageOwner` tests**:
  - A page goes to the longest module name it starts with (`shop-tasks-notices` → `shop-tasks`; `shop-hours` → `shop`).
  - A module's own page (`shop-tasks`) and a page that matches no module (`start`) are expected to be `toBeUndefined()`.

## Relationships
- Imports `moduleSidebar`, `pageOwner`, `renderModuleList` and the `CatalogEntry` type from `scripts/docs/module-catalog.ts`. That file is the only code under test.
- `tests/unit/scripts/ops/reencrypt.test.ts` is a graph neighbor, but this file does not reference it.

## Notes
- The header comment says the `docs/…` strings in this file are inputs to the citation checker, not real citations.
- The expected output matches the rendered Markdown exactly, including the em dash and the relative `./` links.
