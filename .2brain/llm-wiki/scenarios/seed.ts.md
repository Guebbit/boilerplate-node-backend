---
source: scenarios/seed.ts
source_sha256: 85528e1474b5371b852b53972480a406f367ed199bac109fc6e8fea01ba412cc
context_sha256: 629b25223eee32382061cd2402952165714d2484f2b20f3f892612aaf5521399
generated_at: 2026-12-14T09:52:40.841410+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/seed.ts

## Purpose
The domain-agnostic seeding primitive that every scenario module writes fixtures through. It defines a minimal repository shape and a single helper that inserts a fixture with a pinned `_id` only if it is not already present. It has no knowledge of any specific domain.

## Key elements
- `SeedOutcome` — type `'created' | 'skipped'`. It records whether a fixture was written or already existed, and the runner counts it.
- `SeedRepository<TFixture>` — structural interface with two members:
  - `findById(id: string)` returns `PromiseLike<unknown>` and is used to check whether the row exists.
  - `create(data: TFixture)` returns `Promise<unknown>` and writes the fixture.
- `insertIfAbsent(repository, fixture)` — takes a fixture whose `_id` is a mongoose `Types.ObjectId`. It calls `findById(fixture._id.toString())`. If a row exists it resolves `'skipped'`. Otherwise it calls `create(fixture)` and resolves `'created'`.

## Relationships
The neighbor scenario modules (`blank.ts`, `furnished.scenario.ts`, `index.ts`, `locales.ts`, `module-fixtures.ts`, `notes.ts`, `users.ts`, `webhooks.ts`) sit alongside this file in the dependency graph. This file imports nothing from them except the `Types` type from `mongoose`. Per its module doc, scenario modules write their fixtures through this primitive, and the runner counts the returned `SeedOutcome`. `tests/unit/scenarios/seed.test.ts` is the unit test for this file.

## Notes
- It deliberately uses `create()` rather than `updateOne(..., { upsert: true })`, so pre-save hooks still run. The password hash is the main example, and a raw driver write would skip it.
- It only inserts and never updates. An existing row is skipped, so re-running does not repair a database seeded from older fixtures. This is why the function is named "insert", not "upsert".
- `SeedRepository` is generic over the fixture type instead of using `create: (data: never)`. The older `never` form made every repository assignable but forced an `as never` cast at the one call site that used it. With the generic, the fixture is type-checked against the repository that stores it.
- The existence check is not atomic with the create. The file has no locking and no handling of concurrent writers.
