---
source: tests/unit/scenarios/scenario-images.test.ts
source_sha256: 2da5007686cb7588c27e0f2d108d6a6633ed95b024d82de262877aaa6cf48d99
context_sha256: 307ab094990487b02691404e3b57a8191b901728df3d7c050c03de878d5bac8b
generated_at: 2026-12-14T14:03:54.438576+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scenarios/scenario-images.test.ts

## Purpose
A unit test that guards the integrity of every `imageUrl` in the demo seed data under `scenarios/`. Each URL must be a URL-style path that resolves to a file the repo ships under `public/`, because `express.static` (`src/app.ts`) serves them and a bad one only shows up as a 404 and "broken images". It exists mainly to catch `imageUrl` values captured from `path.join()` on Windows, which contain backslashes.

## Key elements
- `SCENARIOS_ROOT` / `PUBLIC_ROOT`: the `scenarios/` folder to scan, and the `public/` folder that `express.static` is rooted at.
- `RUNNER_FILES`: the set `apply.ts`, `run-server.ts` and `run-live.ts`. These files run side effects (database connection or boot) when required, so the scan skips them.
- `collectImageUrls()`: lists `scenarios/`, skips non-`.ts` files and the runner files, and synchronously `require()`s each remaining file. It recursively walks every exported array and collects each string `imageUrl` as a `[label, url]` pair. The label is a path such as `name.export[i].key`, so a failure names the offending row. The walk is deep because order rows embed a product snapshot with its own copy of the URL.
- `imageUrls`: the result of `collectImageUrls()`, computed once at module load.
- `describe('seed row imageUrls')` tests:
  - **Collects a url from every row that has one**: checks the collected count is at least 5, or 0 when the `scenarios/` catalogue file the test checks for is absent. This stops the other tests passing vacuously over an empty list.
  - **Is a URL path, not a filesystem path**: no backslashes.
  - **Is rooted at the static mount**: starts with `/`.
  - **Points at a file that ships with the repository**: `existsSync(public + url)`.
  - **Lives under `/images/seed/`**: seed images are committed content, while other `public/images/` files are runtime uploads that `.gitignore` drops.

## Relationships
- The listed graph neighbor, `tests/unit/scripts/mutation/ci/waves.test.ts`, is not referenced in the file's content, so no direct interaction is visible.
- It reads the `scenarios/` data files directly and checks them against files in `public/`.
- It relies on `scenarios/` files exporting their row arrays separately from the `seed*Collection` functions, so importing them needs no database.

## Notes
- Each assertion collects all offending labels and compares them to `[]`. This replaces `it.each` per row, which produced hundreds of identical failures.
- The walk covers the directory rather than importing named files, so new domains are covered automatically and deleted ones drop out of the sweep.
- The synchronous `require` (with an eslint-disable comment) is needed because `it.each`-style collection needs the list at file-collection time. It relies on ts-jest running the suite as CommonJS.
- `path.sep` is deliberately not used, so the rules behave the same on every platform.
- The runners are excluded because requiring them would hit a database, which the `unit-layer-stays-database-free` rule (`.dependency-cruiser.cjs`) exists to catch elsewhere.
