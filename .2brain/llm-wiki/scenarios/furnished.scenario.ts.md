---
source: scenarios/furnished.scenario.ts
source_sha256: 288d9c879d954c0cd5344852deba0e1a645e09b0149d55d4d876d1d0418337fa
context_sha256: 188de3966e2cbd023594d941fe4e80b6639b849c89c89e75e94c579343717c17
generated_at: 2026-12-14T09:50:46.422967+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/furnished.scenario.ts

## Purpose
Defines the `furnished` scenario: the access model plus every `moduleFixtures` fixture the tree still has, seeded as starting rows only. It is the default scenario (`scenarios/index.ts`), so the repo opens with every present module's fixtures loaded. It is discovered by `npm run regenerate`.

## Key elements
- `seedFurnished` (internal): seeds the access model, then runs all `moduleFixtures` entries in the fewest sequential waves their `after` graph allows, and flattens the per-wave outcomes into one `SeedOutcome[]`.
- `scenario` (exported): `{ seed: seedFurnished, subjects: {} }`. `scenarios/index.ts` registers it under the name `furnished`.

## Relationships
- `./access-model`: `seedAccessModel()` runs first. Nothing can resolve a caller until a tenant exists to be a member of.
- `./module-fixtures`: supplies `moduleFixtures` and `asWaveEntries`, which converts the fixtures into the entries the wave runner takes.
- `./waves`: `runInWaves` executes those entries in dependency-ordered waves.
- `./seed` (via the `@scenarios/seed` alias): supplies the `SeedOutcome` type only.

## Notes
- Ordering is strict: the access model finishes before any module fixture starts.
- `subjects` is empty, so this scenario defines no subjects.
