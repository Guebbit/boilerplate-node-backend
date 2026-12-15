---
source: tests/cross-cutting/raw-body-paths.test.ts
source_sha256: 96a26d83af6edb5141017a2ce0319361a4cddf50204d062195f2e23017f8c08c
context_sha256: 6a78856255f20c7e7965762e11c408f66934dde9ed30969c45fcfac5bdaa2925
generated_at: 2026-12-14T13:00:06.367630+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/raw-body-paths.test.ts

## Purpose
A cross-cutting guard test that checks every enabled module's `rawBodyPaths` resolves to a route actually mounted on that module's own router. The security setup builds the JSON parser's raw-body allowlist by concatenating these paths with the first mount's `basePath`. A typo therefore fails silently: the path never matches and the JSON body parser re-encodes the body. Signature checks downstream then fail against bytes the caller didn't sign. This test turns that silent failure into a visible one.

## Key elements
- `describe('rawBodyPaths')` with a single test: *resolves every declared path to a route mounted on the same module's router*.
- For each module in `enabledModules`:
  - Skips modules with no `rawBodyPaths` (or an empty list).
  - Builds a `mounted` set of route paths. It takes the first mount (`mounts[0]`) and runs its `routes` through `routeSignatures`. Each signature is split on a space and the second part, the path, is kept.
- `covers(path)`: a declared path is valid if it equals a mounted route, or if a mounted route starts with `${path}/`. For example, `/webhook` covers `/webhook/:provider`. This mirrors the allowlist's segment-boundary matching.
- Collects a message for each uncovered path: `<module name>: rawBodyPaths declares "<path>", which no route on its own router mounts`. It asserts the resulting list `toEqual([])`.

## Relationships
- `src/modules.ts`: provides `enabledModules`. The test reads each module's `name`, `rawBodyPaths` and `mounts`.
- `tests/support/routes.ts`: imported as `@tests/routes`. Its `routeSignatures` flattens a mount's routes into signature strings that begin with the method, then a space, then the path.

## Notes
- Only `mounts[0]` is inspected. This matches the allowlist composition, which uses the first mount's `basePath` alone. Routes on later mounts do not count as covering a path.
- The test relies on the signature format being `"<METHOD> <path>"`. It takes `split(' ', 2)[1]` as the path.
- Coverage is by prefix at a `/` boundary only. A declared path like `/web` does not cover `/webhook`.
