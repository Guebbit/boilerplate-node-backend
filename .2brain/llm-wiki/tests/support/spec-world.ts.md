---
source: tests/support/spec-world.ts
source_sha256: 4deb0f028de63b13b7fef68e6fb85055c09c2543089cd580f321f3385e5b0efb
context_sha256: 9d224ce497a49d61b0244a4c8beee4de75fea601c25e898c2397b32c19127808
generated_at: 2026-12-29T06:46:19.293642+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/spec-world.ts

## Purpose
Builds the "world" of seeded rows that spec-driven tests need when they call templated paths from `openapi.yaml`, so `{id}` resolves to something that exists and handlers get past their 404. It is shared by the fuzz suite and the write-operation contract walk. The file is module-agnostic: it discovers each module's `src/modules/<name>/tests/spec-world.ts` from disk. When a module is removed, its seeder goes with it and the sweeps keep running on the remaining modules.

## Key elements
- `OBJECT_ID`: a syntactically valid ObjectId that no row holds. It is the fallback for a path parameter whose resource kind isn't seeded.
- `World`: `Record<string, string>` that maps each contribution's `key` (e.g. `noteId`) to the id of the row it seeded.
- `SpecWorldOwner`: `{ id }`, the account a sweep runs as.
- `SpecWorldContribution`: the shape each module exports as `specWorld`. Its fields:
  - `key`
  - `needs?`: keys that must be seeded first.
  - `seed(owner, world)`
  - `prepareForDelete?(id)`
  - `parameters?`: path-parameter names that always mean this row.
  - `pathPrefixes?`: `RegExp[]` matched against the templated path.
  - `literals?`: fixed values for vocabulary parameters.
  - `personalData?`: the `personalData` section the seeded row lands in, used by the export-isolation sweep.
- `loadContributions()`: finds modules via `modulesWith(MODULES_ROOT, 'tests/spec-world.ts')` and loads each with a dynamic `import('@modules/<name>/tests/spec-world')`. The result is cached in a module-level promise. It throws if a file has no usable `specWorld` export, meaning an object with a `seed` function.
- `seedWorld(owner, path?, alsoKeys?)`: seeds only the rows the path names (via `parameters` or `pathPrefixes`), plus `alsoKeys` and their transitive `needs`. With no `path`, it seeds every module's row. Rows are seeded in dependency order, and it throws if some `needs` can never be satisfied.
- `prepareForDelete(path, world)`: runs the owning module's `prepareForDelete` for the row `{id}` names. It is a no-op if the module ships none.
- `requiredHeadersOf(operation)`: gives each required header a fresh `randomUUID()`. This fits the `Idempotency-Key` header, since a reused key would replay or mismatch.
- `buildUrl(operation, world)`: substitutes every path parameter in `operation.path`.
- Internal helpers:
  - `parameterValue`: resolves a parameter's value. Precedence is `LITERAL_PARAMETERS`, then any name containing "token" (`'tok'`), then a contribution's `literals`, then the owning contribution's seeded id, then `OBJECT_ID`.
  - `owningContribution`: finds which contribution owns a parameter. A contribution whose `parameters` list the name wins over one matched only by `pathPrefixes`.
  - `namesRowOf`: tests whether a path names a contribution's row.
  - `seededFrom`: a `WeakMap<World, contributions>` that remembers which contributions seeded each world.
- `LITERAL_PARAMETERS`: fixed values for `locale` (`en`), `method` (`totp`), `provider` (`fake`) and `app` (`demo-be`).

## Relationships
- `scripts/modules-on-disk.ts`: supplies `modulesWith`, which locates the modules that ship a `tests/spec-world.ts`.
- `tests/support/paths.ts`: supplies `MODULES_ROOT`.
- `tests/support/spec-walk.ts`: supplies the `Operation` type. `requiredHeadersOf` and `buildUrl` read its `requiredHeaders`, `pathParameters` and `path`.
- `src/modules/{account,notes,personal-tokens,users}/tests/spec-world.ts`: each exports a `specWorld` contribution that is loaded dynamically.
- Consumers (the other neighbor files): the fuzz tests, the contract tests, `tests/integration/malformed-ids.test.ts`, `tests/integration/method-not-allowed.test.ts`, `tests/support/list-sweep.ts` and the personal-data export isolation test. The file itself shows only the fuzz suite and the write-operation contract walk as shared consumers. The `personalData` field exists for the export-isolation sweep.

## Notes
- Seeding is per operation, because every test starts on an empty database.
- `buildUrl` should be given a world from `seedWorld`. A hand-built world carries no contribution info, so `{id}` falls back to `OBJECT_ID`.
- `seedWorld` seeds each batch of ready entries sequentially so that later rows can read earlier ids.
- A 404 from an unseeded parameter is acceptable, but a 500 is not. That is the stated reason `OBJECT_ID` is well-formed.
- The dynamic `import()` uses a computed specifier, which jest's CJS runtime resolves through `moduleNameMapper`.
- See `docs/build/module-removal.md` for cleaning up by hand after a module is removed.
