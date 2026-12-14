---
source: scenarios/furnished.scenario.ts
source_sha256: fc398004ffdfd897259fe7a5d2a24a94fc9e6ff3cae6248aeafc15b1f937968f
context_sha256: f7887d7702d5162b32cb30ab4cf5dfb4adf5eb205accde9c4bcc41eb1a995dc3
generated_at: 2026-12-14T07:02:50.783976+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/furnished.scenario.ts

## Purpose
Defines the `furnished` scenario: it seeds every fixture in `moduleFixtures` as starting rows only. It is the default scenario registered by `scenarios/index.ts`, so the repo opens with fixtures for every module still present in the tree. It is discovered by `npm run regenerate`.

## Key elements
- `seedFurnished` (private) — calls `runInWaves(asWaveEntries(moduleFixtures))`, then flattens the per-wave results into a single `SeedOutcome[]`. Waves are the fewest sequential waves the entries' `after` graph allows.
- `scenario` (exported) — the object `scenarios/index.ts` registers under the name `furnished`. It has `seed: seedFurnished` and an empty `subjects: {}`.

## Relationships
- `scenarios/module-fixtures.ts` — supplies `moduleFixtures` (the fixture set) and `asWaveEntries`, which adapts it into entries for the wave runner.
- `scenarios/waves.ts` — supplies `runInWaves`, which executes the entries in dependency-ordered waves and returns outcomes per wave.
- `scenarios/seed.ts` — supplies the `SeedOutcome` type (imported from `@scenarios/seed`) that `seed` resolves to.

## Notes
- The scenario adds no fixtures of its own. What it seeds depends entirely on what `moduleFixtures` contains.
- `subjects` is empty, so this scenario declares no subjects.
