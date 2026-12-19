---
source: tests/support/spec-world.ts
generated_at: 2026-12-19T06:33:05.697754+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/spec-world.ts

## Purpose
Gives spec-driven tests (the fuzz suite and the write-operation contract walk) real rows to point at. A templated path from `openapi.yaml` needs `{id}` to name something that exists, so the handler runs past its 404. The file is module-agnostic. Each module that owns a row ships its own `src/modules/<name>/tests/spec-world.ts`, which this file discovers on disk. If a module is removed, its seeder goes with it and the sweeps keep running on the remaining modules.

## Key elements
- `OBJECT_ID`: a well-formed ObjectId that nothing holds. It is the fallback value for a path parameter whose resource kind isn't seeded.
- `World`: a `Record<string, string>` that maps each contribution's `key` (for example `noteId`) to the id of the row it seeded.
- `SpecWorldOwner`: `{ id }`, the account a sweep runs as.
- `SpecWorldContribution`: the shape a module exports as `specWorld`.
  - `key`: the `World` key the seeded id is stored under.
  - `needs?`: keys that must be seeded first.
  - `seed(owner, world)`: creates one row and returns its id.
  - `prepareForDelete?`: puts the row in a state its DELETE accepts.
  - `parameters?`: path-parameter names that always mean this row.
  - `pathPrefixes?`: regexes for templated-path prefixes whose parameters mean this row.
  - `literals?`: fixed values for vocabulary parameters.
  - `personalData?`: the `personalData` section the seeded row lands in, for the export isolation sweep.
- `loadContributions()`: finds modules that have a `tests/spec-world.ts` file, then dynamically imports `@modules/<name>/tests/spec-world`. The result is cached in a module-level promise. It throws if a file has no valid `specWorld` export (an object with a `seed` function).
- `seedWorld(owner, path?, alsoKeys?)`: seeds only the rows a path names, plus the rows they `needs` and any `alsoKeys`. With no `path`, it seeds every module's row. It seeds in dependency order and throws if a contribution needs a key no module seeds. It returns the `World`.
- `prepareForDelete(path, world)`: runs the owning module's `prepareForDelete` for the row `{id}` names. If the module ships none, it resolves with no effect.
- `requiredHeadersOf(operation)`: returns a fresh `randomUUID()` for each required header. Today the only required header is `Idempotency-Key`.
- `buildUrl(operation, world)`: replaces each path parameter in `operation.path` with a concrete value.

## Relationships
- `scripts/modules-on-disk.ts`: `modulesWith(MODULES_ROOT, 'tests/spec-world.ts')` supplies the module names to load.
- `tests/support/paths.ts`: supplies `MODULES_ROOT`.
- `tests/support/spec-walk.ts`: supplies the `Operation` type that `requiredHeadersOf` and `buildUrl` take.
- `src/modules/account/tests/spec-world.ts`, `src/modules/notes/tests/spec-world.ts`, `src/modules/users/tests/spec-world.ts`: the contributions that `loadContributions` discovers and imports.
- Tests and helpers that import from this file are the fuzz tests, the contract tests, the cross-cutting export-isolation test, the malformed-ID and method-not-allowed tests, and `tests/support/list-sweep.ts`. The file doesn't show which exports each one uses.

## Notes
- Each operation gets fresh rows, because every test starts on an empty database.
- `seededFrom`, a `WeakMap<World, SpecWorldContribution[]>`, records which contributions built a world, so `buildUrl` can resolve parameters. A hand-built `World` has no entry and names no module's rows, so every non-literal parameter resolves to `OBJECT_ID`.
- `parameterValue` resolves a parameter in this order:
  1. The built-in `LITERAL_PARAMETERS`: `locale`, `method`, `provider`, and `app`.
  2. Any name containing "token" (case-insensitive), which gets `'tok'`.
  3. A contribution's `literals`.
  4. The seeded row of the owning contribution.
  5. `OBJECT_ID`.
- `owningContribution` matches a parameter by `parameters` name before it tries `pathPrefixes`. So `{orderId}` under another module's prefix still resolves to an order.
- The dynamic `import()` uses a computed specifier, which jest's CJS runtime resolves through `moduleNameMapper`.
- A 404 is an acceptable outcome for an unseeded parameter. A 500 is not.
