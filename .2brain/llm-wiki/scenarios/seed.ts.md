---
source: scenarios/seed.ts
source_sha256: 85528e1474b5371b852b53972480a406f367ed199bac109fc6e8fea01ba412cc
context_sha256: c145c1288ac16100c13912f5e1cdca73eec48866193893138c08e8f8442ba68f
generated_at: 2026-12-14T07:04:16.504247+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/seed.ts

## Purpose

The domain-agnostic seeding primitive that scenario modules use to write fixtures. It defines a minimal repository shape and a single helper that inserts a fixture by its fixed `_id` only if that row is not already present.

## Key elements

- `SeedOutcome`: type `'created' | 'skipped'`. It records whether a fixture was written or already existed, and the runner counts these values.
- `SeedRepository<TFixture>`: the structural slice of a repository that seeding needs.
  - `findById(id: string)` returns a `PromiseLike<unknown>` and checks whether the row is already seeded.
  - `create(data: TFixture)` returns a `Promise<unknown>` and writes the fixture.
  - It is generic over the fixture type, so a fixture is type-checked against the repository that will store it. This replaced a `create: (data: never)` signature that needed an `as never` cast.
- `insertIfAbsent(repository, fixture)`: looks up `fixture._id.toString()` via `findById`. If a row exists, it resolves `'skipped'`. Otherwise it calls `create(fixture)` and resolves `'created'`. `TFixture` must have an `_id: Types.ObjectId`.

## Relationships

The neighbor list gives no import details beyond what is in this file. The file's own doc comment says every scenario module writes fixtures through it, so the scenario files (`blank.ts`, `furnished.scenario.ts`, `module-fixtures.ts`, `notes.ts`) and `index.ts` are the likely consumers of these exports. `tests/unit/scenarios/seed.test.ts` is its unit test.

The file imports only the `Types` type from `mongoose`.

## Notes

- It uses `create()`/`save()` rather than `updateOne(..., { upsert: true })`, so pre-save hooks still run. The password hash is the main example, since a raw driver write would skip it.
- An existing row is skipped, never updated. Re-running does not repair a database that was seeded from older fixtures. This is why the function is named "insert", not "upsert".
- The existence check and the create are not atomic. The file has no handling for concurrent seeding.
