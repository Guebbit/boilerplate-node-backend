---
source: tests/unit/scripts/setup/required-keys.test.ts
source_sha256: f1fde34dd16691254432563174eba872eabaee9af31703a3d8f3c47a778f1a1d
context_sha256: 7dc02954e6a4c2a0c5a2d15254140a6afd26be9bf6118ddf4672485a96389767
generated_at: 2026-12-14T09:32:39.895145+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/setup/required-keys.test.ts

## Purpose
Unit tests for `fillableKeys()`, which lists every real placeholder that `npm run setup` can fill. The list is derived from the enabled modules and the app-level checks, not from a hand-kept list. The header comment states that a new module's secret is covered as soon as it declares one, so this test file should never need editing for that.

## Key elements
- `describe('fillableKeys')`: calls `fillableKeys()` once and shares the result across three tests.
- **Well-known keys test**: asserts the result contains at least `NODE_ADMIN_KEY` and `NODE_PSEUDONYM_KEY`.
- **No-placeholder test**: asserts `NODE_URL` is absent. It is required but has no placeholder, because it is an operator's own value and not a stand-in.
- **No-duplicates test**: asserts each key appears once, even when several modules declare it.

## Relationships
- Imports `fillableKeys` from `scripts/setup/required-keys.ts`, the only module under test. Each returned entry exposes a `key` property, which is all the tests read.

## Notes
- The tests only check a minimum set (`arrayContaining`) and never an exact list. This keeps them stable as modules add secrets.
- They run against the real module and app-check declarations, with no mocks, so they also guard those declarations.
