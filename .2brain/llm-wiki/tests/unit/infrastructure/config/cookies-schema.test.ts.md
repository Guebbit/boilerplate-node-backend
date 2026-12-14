---
source: tests/unit/infrastructure/config/cookies-schema.test.ts
source_sha256: b08163823f455570ad1ea7eadbf4e7a7ac65b152d9da3cebdda518ac6d4347f9
context_sha256: 9a859797e6d63bacd2e5ab8cf3f0b42552c7ce73e4f7c1f68c662a587d572614
generated_at: 2026-12-14T09:02:19.293453+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/config/cookies-schema.test.ts

## Purpose
Unit tests for the Zod schemas that validate the cookie inventory at `shared/rules/cookies.generated.yaml`. They check that the schema rejects malformed inventories, and that the committed YAML file satisfies it. Cookie names and lifetimes are not tested here; the file header says they are pinned where the cookies are set.

## Key elements
- `row`: a single valid cookie row (`__Host-thing`, setter `backend`, kind `cookie`, necessity `necessary`, `secret: false`). Tests spread it and break one field at a time.
- `documentOf(cookies)`: wraps rows (keyed by id) into `{ cookies }`.
- **`shared/rules/cookies.generated.yaml`** suite: reads and parses the committed file with `yaml`, then asserts `cookiesSchema.safeParse` succeeds.
- **`the cookies schema`** suite (`cookiesSchema`):
  - Accepts a row with a constant `maxAgeMs`.
  - Accepts a row with a word `lifetime` (e.g. `'challenge'`).
  - Refuses, via `it.each`:
    - an empty inventory;
    - a non-camelCase id;
    - an unknown field (`httpOnly`);
    - an unknown setter (`cdn`);
    - `maxAgeMs: 0`;
    - both `maxAgeMs` and `lifetime`;
    - the same `name` used by two rows.
- **`the cookies fragment schema`** suite (`cookiesFragmentSchema`):
  - Accepts a module's rows, including an empty `cookies` object.
  - Refuses a non-camelCase id, an unknown field, and an extra top-level key beside `cookies`.

## Relationships
- Imports `cookiesSchema` and `cookiesFragmentSchema` from `src/infrastructure/config/shared-rules/cookies.ts`, the code under test.
- Imports `REPO_ROOT` from `tests/support/paths.ts` (via the `@tests/paths` alias) to locate the committed YAML file.

## Notes
- The fragment schema is looser than the full schema. It accepts an empty `cookies` map, which the full schema refuses. The whole-inventory rules also include duplicate-name rejection, though the tests only show duplicates being refused by the full schema.
- The tests assert only `.success`, not specific error messages.
