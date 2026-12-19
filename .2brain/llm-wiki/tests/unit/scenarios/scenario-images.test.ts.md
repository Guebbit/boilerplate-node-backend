---
source: tests/unit/scenarios/scenario-images.test.ts
source_sha256: 2da5007686cb7588c27e0f2d108d6a6633ed95b024d82de262877aaa6cf48d99
context_sha256: 307ab094990487b02691404e3b57a8191b901728df3d7c050c03de878d5bac8b
generated_at: 2026-12-19T04:47:40.203322+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scenarios/scenario-images.test.ts

## Purpose
A Jest unit test that checks the integrity of every `imageUrl` in the demo seed dataset under `scenarios/`. Each one must be a URL path that resolves to a file shipped in the repo's `public/` folder. That folder is served statically, so a bad path gives the browser a 404. The test exists because a Windows-style `\images\x.jpg` captured from `path.join()` would otherwise only surface as "broken images".

## Key elements
- `SCENARIOS_ROOT` / `PUBLIC_ROOT`: the `scenarios/` directory scanned, and the `public/` directory that a leading `/` in an `imageUrl` maps to.
- `RUNNER_FILES`: `apply.ts`, `run-server.ts` and `run-live.ts`. These act or connect to Mongo as soon as they are `require()`'d, so the scan skips them.
- `collectImageUrls()`: reads every other `.ts` file directly under `scenarios/` with a synchronous `require`. For each exported array it recursively walks the values and collects `[label, url]` pairs for every string `imageUrl` key. The label looks like `file.export[i].key`, so a failure names the offending row. The walk goes deep because order rows embed product snapshots that carry their own `imageUrl` copy.
- `imageUrls`: the collected list, computed at module load.
- Tests in `describe('seed row imageUrls')`:
  - Collects at least 5 URLs. The floor is 0 if the products scenario file is absent, and the test guards against a vacuous pass if the walk breaks.
  - Contains no backslashes.
  - Starts with `/`.
  - Points at an existing file under `public/`.
  - Starts with `/images/seed/`.

  Each check is a single assertion that the offender-label list equals `[]`, not one test per row.

## Relationships
`tests/unit/scripts/mutation/ci/waves.test.ts` is the only listed graph neighbor. This file has no direct code dependency on it beyond sharing the unit-test layer. The visible content shows no interaction with it.

The file does depend on the `scenarios/` data files and `public/images/seed/`.

## Notes
- Scenario files must export their row arrays separately from the `seed*Collection` functions that write them. Importing the data must then not connect to a database.
- The loader uses `require` because `it.each`-style collection needs the list synchronously. ts-jest runs the suite as CommonJS, and the line carries an eslint-disable for `no-require-imports`.
- New scenario files are covered automatically because the scan walks the directory instead of importing files by name.
- The walk only reads `.ts` files directly under `scenarios/`, not subdirectories.
- The seed-prefix rule exists because everything else under `public/images/` is a runtime upload that `.gitignore` drops.
