---
source: tests/unit/scripts/setup/required-keys.test.ts
source_sha256: a92371abacf112b95fb4385e4b0bfe064b4a41389c60a11c24c04765624e10f3
context_sha256: 7dc02954e6a4c2a0c5a2d15254140a6afd26be9bf6118ddf4672485a96389767
generated_at: 2026-12-14T14:17:53.753012+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/setup/required-keys.test.ts

## Purpose
Unit tests for `fillableKeys()` from `scripts/setup/required-keys.ts`. That function lists every real placeholder `npm run setup` can fill. It derives the list from the enabled modules and the app-level checks, not from a hand-kept list. These tests confirm the derived output is sensible. The file's header comment says a new module's secret is covered as soon as the module declares one, so these tests should never need editing for that.

## Key elements
- `describe('fillableKeys')`: calls `fillableKeys()` once and shares the result across the three tests.
- **Well-known secrets test**: asserts the key names include `NODE_TOKEN_ACCESS`, `NODE_TOKEN_REFRESH` and `NODE_METRICS_TOKEN`, using `arrayContaining`, so extra keys are allowed.
- **No-placeholder test**: asserts `NODE_URL` is absent. It is required but has no placeholder, because it is an operator's own value rather than a stand-in.
- **No-duplicates test**: asserts each key appears once, even when several modules declare it.

## Relationships
- Imports `fillableKeys` from `scripts/setup/required-keys.ts` and exercises only that export. It reads the `key` field of each returned entry.

## Notes
- The first line, `// requires-module: account, observability`, appears to declare the modules this test depends on. The well-known token and metrics keys are presumably declared by those two modules, but the file does not say so. How that comment is consumed is not visible here.
- The assertions use specific key names, but the list of keys is not hard-coded, so the tests don't need editing when modules are added.
