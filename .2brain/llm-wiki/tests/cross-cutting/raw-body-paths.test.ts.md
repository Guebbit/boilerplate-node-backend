---
source: tests/cross-cutting/raw-body-paths.test.ts
source_sha256: 96a26d83af6edb5141017a2ce0319361a4cddf50204d062195f2e23017f8c08c
context_sha256: 6a78856255f20c7e7965762e11c408f66934dde9ed30969c45fcfac5bdaa2925
generated_at: 2026-12-14T08:32:10.060215+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/raw-body-paths.test.ts

## Purpose
A cross-cutting Jest test that checks every enabled module's `rawBodyPaths` against the routes actually mounted on that module's own router. The security module composes these paths into the JSON parser's raw-body allowlist by concatenating them with the first mount's `basePath`. A typo therefore fails silently. The path never matches, the JSON body parser re-encodes the body, and downstream signature checks fail against bytes the caller never signed. This test turns that silent failure into a visible one.

## Key elements
- `describe('rawBodyPaths')` has a single test: "resolves every declared path to a route mounted on the same module's router".
- For each module in `enabledModules`, the test:
  - skips modules that declare no `rawBodyPaths` (`?? []`, then an empty-list check);
  - builds a `mounted` set of route paths from `appModule.mounts[0].routes` only, using `routeSignatures` and taking the second space-separated token of each signature (`"METHOD /path"`);
  - uses a local `covers(path)` helper: a declared path is valid if it equals a mounted route or is a segment-boundary prefix of one (`route.startsWith(`${path}/`)`). For example, `/webhook` covers `/webhook/:provider`;
  - collects a message for each uncovered path: `<name>: rawBodyPaths declares "<path>", which no route on its own router mounts`.
- The final assertion is `expect(dangling).toEqual([])`, so any failure lists every offending module and path.

## Relationships
- `src/modules.ts`: provides `enabledModules`. Each module supplies `name`, optional `rawBodyPaths`, and `mounts` (with `routes`).
- `tests/support/routes.ts`: imported via the `@tests/routes` alias. It provides `routeSignatures`, which turns a module's routes into `"METHOD /path"` strings.

## Notes
- Only `mounts[0]` is inspected. This matches the allowlist composition, which uses the first mount's `basePath` alone. Raw-body paths that belong to a later mount will be reported as dangling.
- Matching is at a segment boundary, so `/web` does not cover `/webhook`.
- A module with no `mounts[0]` has an empty route set, so any `rawBodyPaths` it declares are reported as dangling.
