---
source: tests/support/spec-world.ts
generated_at: 2026-12-19T04:45:17.569778+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/spec-world.ts

## Purpose
Provides the "world" that spec-driven requests run against. A templated path from `openapi.yaml` needs `{id}` to name a row that exists, so the handler gets past its 404. The fuzz suite and the write-operation contract walk share this file. It names no module. Each module that owns a row ships its own `src/modules/<name>/tests/spec-world.ts`, which is found on disk. When a module is removed, its seeder goes with it and the sweeps keep running on the remaining modules.

## Key elements
- `OBJECT_ID`: a syntactically valid ObjectId that nothing holds. It is the fallback for a path whose resource kind isn't seeded.
- `World`: a `Record<string, string>` that maps each contribution's `key` (e.g. `noteId`) to the id of the row it seeded.
- `SpecWorldOwner`: `{ id }`, the account the sweep runs as.
- `SpecWorldContribution`: what a module exports as `specWorld`. Its fields are:
  - `key`
  - `seed(owner, world)`
  - optional `needs`: keys that must be seeded first
  - optional `prepareForDelete`
  - optional `parameters`: path-parameter names that always mean this row
  - optional `pathPrefixes`: regexes for templated-path prefixes
  - optional `literals`: fixed values for vocabulary parameters
  - optional `personalData`: the personal-data export section the row lands in, used by the export isolation sweep
- `loadContributions()`: finds modules via `modulesWith(MODULES_ROOT, 'tests/spec-world.ts')` and dynamically imports `@modules/<name>/tests/spec-world`. The result is cached in a module-level promise. It throws if a file has no usable `specWorld` export, meaning an object with a `seed` function.
- `seedWorld(owner, path?, alsoKeys?)`: seeds only the rows the path names, plus rows named in `alsoKeys` and transitive `needs`. With no path it seeds every module's row. Seeding runs in dependency order. It throws if a contribution needs a key no module seeds.
- `prepareForDelete(path, world)`: runs the owning contribution's `prepareForDelete` for the row `{id}` means, or does nothing if there is none.
- `requiredHeadersOf(operation)`: gives each required header a fresh `randomUUID()`. This matters for `Idempotency-Key`, where a reused value replays or mismatches.
- `buildUrl(operation, world)`: substitutes every path parameter in `operation.path`.

## Relationships
- `scripts/modules-on-disk.ts`: supplies `modulesWith`, which discovers the modules that ship a `tests/spec-world.ts`.
- `tests/support/paths.ts`: supplies `MODULES_ROOT`.
- `tests/support/spec-walk.ts`: supplies the `Operation` type. It provides `requiredHeaders` and `pathParameters`, which `requiredHeadersOf` and `buildUrl` read.
- `src/modules/notes/tests/spec-world.ts`: an example module contribution, loaded dynamically as a `specWorld` export. The `noteId` key appears in the doc comments.
- `tests/fuzz/endpoints.fuzz.test.ts`, `tests/fuzz/negative.fuzz.test.ts`, `tests/contract/request-contract.test.ts`, `tests/integration/malformed-ids.test.ts` and `tests/integration/method-not-allowed.test.ts`: sweeps that use this world to seed rows and build URLs. The header comment names the fuzz suite and the write-operation contract walk as the shared consumers. The other usages are inferred from the graph, not shown in this file.

## Notes
- Parameter resolution order in `parameterValue`: the built-in `LITERAL_PARAMETERS` (`locale`, `method`, `provider`, `app`), then any name containing "token" (returns `'tok'`), then a contribution's `literals`, then the owning contribution's seeded id, and finally `OBJECT_ID`.
- Owner lookup in `owningContribution` prefers a contribution that lists the parameter in `parameters` over one that only matches a `pathPrefixes` regex. So `{orderId}` under another module's prefix still resolves to the order.
- A `World` holds only ids. The contributions it was seeded from are tracked in a `WeakMap`, so `buildUrl` and `prepareForDelete` only work properly with a world returned by `seedWorld`. A hand-built world names no module's rows.
- The world is seeded per operation, because every test starts on an empty database.
- The dynamic `import()` uses a computed specifier. Jest's CJS runtime resolves it through `moduleNameMapper`.
