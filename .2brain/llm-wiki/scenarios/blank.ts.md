---
source: scenarios/blank.ts
source_sha256: 7554604ad2acafbefa75f6a6938cb4908c494c7b9d590504a8a07280355f8088
context_sha256: 0d5f9e4af09e9584ac94f38626407cdd31b95e323ee53a6399103cafabadb5e2
generated_at: 2026-12-14T09:50:18.029152+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/blank.ts

## Purpose
Defines the `blank` scenario: harness infrastructure only, meaning the access model, the named user accounts, and the `moduleFixtures` entries marked `baseline`. Behaviour e2e specs that create everything they assert restore into this scenario instead of `furnished`.

## Key elements
- `seedBlank(): Promise<SeedOutcome[]>` is the only export. It seeds the access model first. Then it seeds the named users and the baseline module fixtures concurrently. It returns one flat array of `SeedOutcome`s, with the users first and the baseline results after.

## Relationships
- `scenarios/index.ts`: its `SCENARIOS` registry reads `seedBlank`. The function is never called directly.
- `scenarios/access-model.ts`: provides `seedAccessModel`, which runs first. It seeds roles and the tenant membership, and nothing can resolve a caller until a tenant exists.
- `scenarios/users.ts`: provides `seedNamedUsersCollection`, which seeds the named accounts.
- `scenarios/module-fixtures.ts`: provides `baselineModuleFixtures()` and `asWaveEntries`. Together they select the `baseline`-marked fixtures and convert them to wave entries.
- `scenarios/waves.ts`: provides `runInWaves`, which executes those wave entries.
- `scenarios/seed.ts`: provides the `SeedOutcome` type (imported from `@scenarios/seed`).

## Notes
- The baseline set is read from `module-fixtures.ts` rather than listed here. This keeps `blank` in step with `furnished` without either scenario importing the other.
- Named users and baseline fixtures run through `Promise.all` because neither reads the other's write.
