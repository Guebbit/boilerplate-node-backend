---
source: scenarios/seed.ts
source_sha256: 85528e1474b5371b852b53972480a406f367ed199bac109fc6e8fea01ba412cc
context_sha256: 27698155df184857c6fb7560d00424ece5736c2c1e295aa26b5cb9d831d520bd
generated_at: 2026-12-24T23:28:35.647947+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/seed.ts

## Purpose
Provides the single seeding primitive that every scenario module writes fixtures through. It knows only a minimal repository shape and a fixture with a pinned `_id`, nothing about any particular domain.

## Key elements
- **`SeedOutcome`**: type `'created' | 'skipped'`. It records whether a fixture was written or already present, and the runner counts these.
- **`SeedRepository<TFixture>`**: structural interface with two members, `findById(id: string)` (returns a `PromiseLike`) and `create(data: TFixture)`. Any module's repository satisfies it. It is generic over the fixture type, so the fixture is checked against the repository that will store it. This replaces an earlier `create: (data: never)` shape that needed an `as never` cast.
- **`insertIfAbsent(repository, fixture)`**: looks the fixture up by `fixture._id.toString()`. If a row exists, it resolves `'skipped'`. Otherwise it calls `repository.create(fixture)` and resolves `'created'`. `TFixture` must extend `{ _id: Types.ObjectId }`.

## Relationships
The file imports only the `Types` type from `mongoose` and has no imports from the neighbor files. The domain scenario modules (`api-keys.ts`, `notes.ts`, `users.ts`, `webhooks.ts`, `personal-tokens.ts` and similar) and the scenario entry points (`blank.ts`, `furnished.scenario.ts`, `index.ts`) sit alongside it in the dependency graph. The file's own docs say every scenario module writes fixtures through it, and that the runner counts its `SeedOutcome` results. `tests/unit/scenarios/seed.test.ts` is the unit test for it.

## Notes
- It uses `create()`/`save()` rather than `updateOne(..., { upsert: true })` so pre-save hooks still run. The password hash is the main example, and a raw driver write would skip it.
- An existing row is never rewritten. Re-running does not repair a database that was seeded from older fixtures. This is why the function is named "insert" rather than "upsert".
