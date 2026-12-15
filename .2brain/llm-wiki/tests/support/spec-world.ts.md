---
source: tests/support/spec-world.ts
generated_at: 2026-12-14T13:33:28.646523+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/spec-world.ts

## Purpose
Builds the "world" a spec-driven request runs against. It seeds the rows a templated `openapi.yaml` path can name and fills the path parameters, so `{id}` points at a real row and a handler gets past its 404. The fuzz suite and the write-operation contract walk share it. It is module-agnostic. Each module ships its own `src/modules/<name>/tests/spec-world.ts` contribution, and this file finds those on disk. A removed module takes its seeder with it, and the sweeps keep running on the remaining modules.

## Key elements
- `OBJECT_ID`: a well-formed ObjectId that nothing holds. It is the fallback for path parameters whose resource kind isn't seeded.
- `World`: a `Record<string, string>` that maps each contribution's `key` (for example `noteId`) to the id it seeded.
- `SpecWorldOwner`: `{ id }`, the account a sweep runs as.
- `SpecWorldContribution`: the interface a module implements.
  - `key`, `needs?` and `seed(owner, world)` describe the row and how to create it.
  - `prepareForDelete?` moves the row into a state its DELETE accepts.
  - `parameters?` and `pathPrefixes?` say which path parameters or URL prefixes name the row.
  - `literals?` gives fixed values for vocabulary parameters.
  - `personalData?` names the `personalData` export section the row lands in.
- `loadContributions()`: finds modules via `modulesWith(MODULES_ROOT, 'tests/spec-world.ts')`. It dynamically imports `@modules/<name>/tests/spec-world` and caches the promise for the run. It throws if a file has no usable `specWorld` export.
- `seedWorld(owner, path?, alsoKeys?)`: seeds only the contributions the path names, plus `alsoKeys` and everything they `needs`. If `path` is omitted, it seeds every module's row. It seeds in dependency order and throws if a need can't be met.
- `prepareForDelete(path, world)`: runs the owning contribution's hook for the row `{id}` names. It does nothing if the module ships no hook.
- `requiredHeadersOf(operation)`: returns a fresh `randomUUID()` for each required header. The only required header today is `Idempotency-Key`.
- `buildUrl(operation, world)`: replaces each `{param}` in the operation's path with a value from the internal `parameterValue`.

## Relationships
- `scripts/modules-on-disk.ts` supplies `modulesWith`, which discovers the modules that ship a spec-world file.
- `src/modules/{account,notes,users}/tests/spec-world.ts` are the contributions that `loadContributions` imports.
- `tests/support/paths.ts` supplies `MODULES_ROOT`.
- `tests/support/spec-walk.ts` supplies the `Operation` type, which provides `path`, `pathParameters` and `requiredHeaders`.
- Consumers include the fuzz suites, the contract tests (`request-contract`, `soft-delete-restore`), the cross-cutting `personal-data-export-isolation` test, and the integration tests `malformed-ids` and `method-not-allowed`. `tests/support/list-sweep.ts` is also a neighbor.
- The file's header comment names only the fuzz suite and the write-operation contract walk as users.

## Notes
- Parameter resolution order in `parameterValue`:
  1. `LITERAL_PARAMETERS` (`locale`, `method`, `provider`, `app`).
  2. Any name containing "token", which gets `'tok'`.
  3. A matching contribution's `literals`.
  4. The owning contribution's seeded id.
  5. `OBJECT_ID`.
- In `owningContribution`, a parameter-name match beats a path-prefix match. For example, `{orderId}` under another module's prefix still resolves to an order.
- The `World` records which contributions seeded it, using a module-private `WeakMap`. `buildUrl` with a hand-built world therefore resolves nothing and falls back to `OBJECT_ID`.
- The world is seeded per operation, because each test starts on an empty database. Seeding only what a path names keeps the sweeps cheap.
- The dynamic `import()` with a computed specifier relies on jest's `moduleNameMapper` to resolve `@modules/...`.
