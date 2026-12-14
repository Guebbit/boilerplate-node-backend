---
source: scenarios/blank.ts
source_sha256: dc0cb26f55d06602cab4e3ee5aea7a27d1f4406e5e51d8348e1dc50f5b968f6e
context_sha256: 8b9eb160c8ae6404a163941f8dbe30ad8ad6a576426490d0c5c0b0f2a19914bf
generated_at: 2026-12-14T07:02:31.230599+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/blank.ts

## Purpose
Defines the `blank` scenario. It seeds harness infrastructure only: the `moduleFixtures` entries marked `baseline`, and nothing else. Behaviour e2e specs that create what they assert restore into `blank` instead of `furnished`.

## Key elements
- `seedBlank()` is the file's only export. It returns `Promise<SeedOutcome[]>`. It takes the baseline fixtures from `baselineModuleFixtures()`, converts them with `asWaveEntries`, and runs them through `runInWaves`. The per-wave results are flattened into one `SeedOutcome[]`.

## Relationships
- `scenarios/index.ts`: its `SCENARIOS` registry reads `seedBlank`. Nothing calls it directly.
- `scenarios/module-fixtures.ts`: supplies `baselineModuleFixtures()` and `asWaveEntries`. The baseline set comes from there, not from a list in this file.
- `scenarios/waves.ts`: supplies `runInWaves`, which executes the entries in waves.
- `scenarios/seed.ts`: supplies the `SeedOutcome` type (type-only import via `@scenarios/seed`).

## Notes
- Because `blank` reads the baseline set from `module-fixtures.ts`, it stays in step with `furnished` without either scenario importing the other.
