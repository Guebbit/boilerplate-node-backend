---
source: tests/unit/infrastructure/config/cookies-schema.test.ts
source_sha256: b08163823f455570ad1ea7eadbf4e7a7ac65b152d9da3cebdda518ac6d4347f9
context_sha256: 9a859797e6d63bacd2e5ab8cf3f0b42552c7ce73e4f7c1f68c662a587d572614
generated_at: 2026-12-14T13:44:51.126615+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/config/cookies-schema.test.ts

## Purpose
Unit tests for the Zod schemas that validate the cookie inventory in `shared/rules/cookies.generated.yaml`. They check that the committed YAML file satisfies the schema, and that the schemas reject malformed inventories. The file's header says cookie names and lifetimes are pinned where the cookies are set, so this file tests only the inventory's shape.

## Key elements
- `row`: one valid cookie row (`name`, `setter: 'backend'`, `kind: 'cookie'`, `purpose`, `necessity: 'necessary'`, `secret: false`). Tests spread it and break one field at a time.
- `documentOf(cookies)`: wraps rows in `{ cookies }`, the shape of a whole document.
- `describe('shared/rules/cookies.generated.yaml')`: reads and parses the committed YAML and asserts that `cookiesSchema.safeParse` succeeds.
- `describe('the cookies schema')`:
  - Accepts a row with a constant `maxAgeMs`.
  - Accepts a row with a words-based `lifetime` (`'challenge'`).
  - Refuses (via `it.each`):
    - an empty inventory
    - a non-camelCase id
    - an unknown field (`httpOnly`)
    - an unknown `setter` (`cdn`)
    - `maxAgeMs: 0`
    - both `maxAgeMs` and `lifetime` on one row
    - the same `name` used by two rows
- `describe('the cookies fragment schema')`:
  - Accepts a module's rows, and also an empty `cookies` object.
  - Refuses a non-camelCase id, an unknown field, and an extra top-level key beside `cookies`.

## Relationships
- Imports `cookiesSchema` and `cookiesFragmentSchema` from `src/infrastructure/config/shared-rules/cookies`, the code under test.
- Imports `REPO_ROOT` from `@tests/paths` (`tests/support/paths.ts`) to locate the committed YAML file.

## Notes
- The full schema refuses an empty inventory, but the fragment schema accepts one. The fragment test is named as accepting rows "even without the whole inventory's rules".
- The duplicate-name check is cross-row: the two rows have different ids but the same `name`.
- The tests only assert `.success`. They don't check error messages or paths.
