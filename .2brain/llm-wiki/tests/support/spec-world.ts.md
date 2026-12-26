---
source: tests/support/spec-world.ts
source_sha256: 4deb0f028de63b13b7fef68e6fb85055c09c2543089cd580f321f3385e5b0efb
context_sha256: 840237580aab00fc3bcda28e9d26fa40b5c8904a43b0ef1c6ed522b8a1941d7c
generated_at: 2026-12-24T23:39:18.606189+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/spec-world.ts

## Purpose
Gives spec-driven tests a "world" of real rows so that templated paths from `openapi.yaml` (e.g. `/orders/{id}`) resolve to something that exists, and handlers run past their 404. It is shared by the fuzz suite and the write-operation contract walk. It is module-agnostic: each module contributes its own seeder through `src/modules/<name>/tests/spec-world.ts`, discovered from disk. Removing a module therefore removes its seeder, and the sweeps keep running on the remaining modules.

## Key elements
- `OBJECT_ID`: a well-formed ObjectId that nothing holds. It is the fallback for a path parameter whose resource kind is not seeded.
- `World`: `Record<string, string>`, mapping each contribution's `key` (e.g. `noteId`) to the id of the row it seeded.
- `SpecWorldOwner`: `{ id }`, the account the sweep runs as.
- `SpecWorldContribution`: the shape a module exports as `specWorld`.
  - `key` is the `World` key the seeded id is stored under.
  - `seed(owner, world)` creates one row and returns its id.
  - `needs` lists keys that must be seeded first.
  - `prepareForDelete` moves a row into a state its DELETE accepts.
  - `parameters` and `pathPrefixes` say which path parameters and URL prefixes name this row.
  - `literals` gives fixed values for vocabulary parameters.
  - `personalData` names the export section the row lands in, for the export isolation sweep.
- `loadContributions()`: dynamically imports `@modules/<name>/tests/spec-world` for every module found by `modulesWith(MODULES_ROOT, 'tests/spec-world.ts')`. The result is cached in a module-level promise. It throws if a file has no usable `specWorld` export (an object with a `seed` function).
- `seedWorld(owner, path?, alsoKeys?)`: seeds only the rows the path names (via `parameters` or `pathPrefixes`), plus `alsoKeys` and their transitive `needs`. With no `path`, it seeds every module's row. It seeds in dependency order and throws if a contribution needs a key that no module seeds.
- `prepareForDelete(path, world)`: runs the owning module's `prepareForDelete` for the row that `{id}` names. If the module ships none, it does nothing.
- `requiredHeadersOf(operation)`: gives each required header a fresh `randomUUID()`. Today the only required header is `Idempotency-Key`, and a reused value would replay or mismatch.
- `buildUrl(operation, world)`: substitutes every path parameter in `operation.path`.

## Relationships
- `scripts/modules-on-disk.ts`: supplies `modulesWith`, which finds the modules that ship a `tests/spec-world.ts`.
- `tests/support/paths.ts`: supplies `MODULES_ROOT`.
- `tests/support/spec-walk.ts`: supplies the `Operation` type (`path`, `pathParameters`, `requiredHeaders`) that `buildUrl` and `requiredHeadersOf` read.
- `src/modules/notes/tests/spec-world.ts`: a concrete contribution, loaded dynamically through `loadContributions`.
- `tests/fuzz/endpoints.fuzz.test.ts`, `tests/fuzz/negative.fuzz.test.ts`, `tests/contract/request-contract.test.ts`, `tests/integration/malformed-ids.test.ts` and `tests/integration/method-not-allowed.test.ts`: consumers of this world and URL-building support.

## Notes
- Parameter value resolution in `buildUrl` goes in this order:
  1. The built-in `LITERAL_PARAMETERS` (`locale`, `method`, `provider`, `app`).
  2. Any name containing "token", which gets `'tok'`.
  3. A contribution's `literals`.
  4. The row of the owning contribution.
  5. `OBJECT_ID`.
- Ownership prefers a contribution that lists the parameter in `parameters` over one whose `pathPrefixes` match the path. So `{orderId}` under another module's prefix is still an order.
- The `World` holds only ids. The contributions it was seeded from are kept in a module-private `WeakMap`, so a hand-built `World` names no module's rows and every parameter falls back to `OBJECT_ID`.
- The seeding comments say a seed runs per operation because every test starts on an empty database.
- The dynamic `import()` uses a computed specifier. Jest's CJS runtime resolves it through `moduleNameMapper`.
