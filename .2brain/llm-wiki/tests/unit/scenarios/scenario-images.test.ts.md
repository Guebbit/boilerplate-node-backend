---
source: tests/unit/scenarios/scenario-images.test.ts
generated_at: 2026-12-14T09:18:44.799347+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scenarios/scenario-images.test.ts

## Purpose
A unit test that guards the integrity of every `imageUrl` in the demo seed dataset under `scenarios/`. Each URL must be a valid URL path that resolves to a file the repository ships in `public/`, because `express.static` serves them and a bad one only appears as a 404 and "broken images". The motivating defect was `path.join()` output carrying Windows backslashes into stored URLs.

## Key elements
- `SCENARIOS_ROOT` / `PUBLIC_ROOT`: the `scenarios/` folder that is scanned, and the `public/` folder that `express.static` is rooted at (a leading `/` in a URL maps here).
- `RUNNER_FILES`: set of `apply.ts`, `run-server.ts`, `run-live.ts`. These act on `require()` (they seed or boot Mongo), so the scan skips them.
- `collectImageUrls()`: reads the directory, skips non-`.ts` files and runners, and synchronously `require()`s each remaining file. For every exported array it recursively walks arrays and objects. It collects each string `imageUrl` as a `[label, url]` pair, where the label is a path like `file.export[i].key`, so failures name the offending row. The walk is deep because order rows embed product snapshots with their own copy of the URL.
- `imageUrls`: the result, computed once at module load.
- `describe('seed row imageUrls')` tests:
  - collects at least 5 urls (0 if the products scenario file, `scenarios/products.ts`, is absent), so the other tests can't pass vacuously on an empty list;
  - no url contains a backslash;
  - every url starts with `/`;
  - every url exists under `public/`;
  - every url starts with `/images/seed/`.
  Each test asserts that the offender label list equals `[]`.

## Relationships
- The only listed graph neighbor is `tests/unit/scripts/mutation/ci/waves.test.ts`. The file shows no direct interaction with it.
- It reads the `scenarios/` data files at runtime and checks them against the `public/` directory.

## Notes
- Scenario files must export their row arrays separately from the `seed*Collection` functions, so importing data never connects to a database.
- The `require` is synchronous because the list is needed while the test file is being collected (for example for `it.each`), and ts-jest runs it as CommonJS. An eslint-disable comment covers the `no-require-imports` rule.
- Offenders are checked in one assertion per rule, not one test per row, to avoid hundreds of identical failures.
- Walking the directory means new domains are covered automatically and deleted ones drop out of the scan.
- `/images/seed/` is required because other files under `public/images/` are runtime uploads that `.gitignore` drops.
- `path.sep` is deliberately not consulted, so the backslash rule holds identically on every platform.
