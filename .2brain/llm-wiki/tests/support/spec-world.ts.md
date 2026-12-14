---
source: tests/support/spec-world.ts
generated_at: 2026-12-14T08:52:51.286203+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/spec-world.ts

## Purpose
Gives spec-driven requests real rows to point at. The fuzz suite and the write-operation contract walk both take templated paths from `openapi.yaml` and need `{id}` to resolve to something that exists, so handlers run past their 404. The file is module-agnostic: each module ships its own `src/modules/<name>/tests/spec-world.ts` contribution, discovered from disk, so removing a module removes its seeder too.

## Key elements
- `OBJECT_ID`: a valid ObjectId that nothing holds, used as the fallback for unseeded resource kinds.
- `World`: `Record<string, string>` mapping each contribution's `key` (e.g. `noteId`) to the id of the row it seeded.
- `SpecWorldOwner`: `{ id }`, the account the sweep runs as.
- `SpecWorldContribution`: what a module exports as `specWorld`:
  - `key`
  - `needs`: keys that must be seeded first.
  - `seed(owner, world)`: creates one row and returns its id.
  - `prepareForDelete(id)`: optional. Puts the row in a state its DELETE accepts.
  - `parameters`: path-parameter names that always mean this row.
  - `pathPrefixes`: regexes for templated-path prefixes whose parameters mean this row.
  - `literals`: fixed values for vocabulary parameters.
  - `personalData`: the `personalData` section the row lands in, used by the export isolation sweep.
- `loadContributions()`: dynamically imports `@modules/<name>/tests/spec-world` for every module that has the file. The result is cached for the run. It throws if a file has no usable `specWorld` export (an object with a `seed` function).
- `seedWorld(owner, path?, alsoKeys?)`: seeds only the rows the path names (all rows if `path` is omitted), plus any `alsoKeys` and their transitive `needs`. It seeds in dependency order and throws if some keys need rows that no module seeds.
- `prepareForDelete(path, world)`: runs the owning module's `prepareForDelete` for the row `{id}` names. It does nothing if the module ships none.
- `requiredHeadersOf(operation)`: gives each required header a fresh `randomUUID()`. Today the only required header is `Idempotency-Key`.
- `buildUrl(operation, world)`: replaces every path parameter in the operation's path with a value.

## Relationships
- `scripts/modules-on-disk.ts`: `modulesWith(MODULES_ROOT, 'tests/spec-world.ts')` finds which modules contribute.
- `tests/support/paths.ts`: provides `MODULES_ROOT`.
- `tests/support/spec-walk.ts`: provides the `Operation` type (`path`, `pathParameters`, `requiredHeaders`) used by `buildUrl` and `requiredHeadersOf`.
- `src/modules/notes/tests/spec-world.ts`: a module contribution, loaded via the `@modules/...` import.
- The contract, fuzz and integration tests (`request-contract.test.ts`, `endpoints.fuzz.test.ts`, `negative.fuzz.test.ts`, `malformed-ids.test.ts`, `method-not-allowed.test.ts`) are the consumers of this API.

## Notes
- Parameter resolution order in `parameterValue`:
  1. Built-in literals: `locale`, `method`, `provider`, `app`.
  2. Any name containing "token" becomes `'tok'`.
  3. A contribution's `literals`.
  4. The owning contribution's seeded id.
  5. `OBJECT_ID`.
- Ownership (`owningContribution`) prefers a contribution whose `parameters` list the exact name over one matching by `pathPrefixes`. So `{orderId}` under another module's prefix still resolves to an order.
- The world holds only ids. The contributions it was seeded from are tracked in a module-level `WeakMap`, so a hand-built `World` passed to `buildUrl` or `prepareForDelete` resolves no module rows.
- A world is meant to be seeded fresh per operation, because every test starts on an empty database.
- `import()` uses a computed specifier so that jest's CJS runtime resolves it through `moduleNameMapper`.
