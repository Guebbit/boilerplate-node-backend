---
source: scenarios/module-fixtures.ts
source_sha256: 063020070e311f53743a99209eecf3ce2716a3544b8de0ba4b519344f1bdf0af
context_sha256: edda13062ce2f9a88a031757c84c5492c57ddc97f35211a8022b3d9d48f3d147
generated_at: 2026-12-14T09:51:27.473833+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/module-fixtures.ts

## Purpose
Holds the per-module fixture table: the rows that exist before anyone uses the app. It is separate from `scenarios/index.ts` so that `blank.ts` can read it without the two files importing each other. `index.ts` builds both `blank` and `furnished` from these entries.

## Key elements
- `ModuleFixtureEntry` (interface): one table entry.
  - `seed`: async function that seeds the module's fixtures and returns `SeedOutcome[]`.
  - `after?`: names of other entries this one's write depends on.
  - `baseline?`: also seeded by `blank`, the harness-only scenario, for rows a spec cannot create itself.
- `moduleFixtures`: the table itself. It is imported from `./module-fixtures.generated` and typed with `satisfies Record<string, ModuleFixtureEntry>`.
- `asWaveEntries(entries)`: reshapes a fixture table or subset into `Record<string, WaveEntry<SeedOutcome[]>>`, mapping `seed` to `run` and carrying `after` over. The result is what `./waves` takes.
- `baselineModuleFixtures()`: returns the entries of `moduleFixtures` whose `baseline` flag is truthy.

## Relationships
- `./waves`: supplies the `WaveEntry` type. `asWaveEntries` produces input for `runInWaves`/`waveOrder`. A name in `after` that is absent from the table is ignored.
- `blank.ts`: runs `baselineModuleFixtures()` through `asWaveEntries`. This is the reason the table lives in its own file.
- `index.ts`: builds `blank` and `furnished` from these entries.
- `apply.ts`: has a compile-time assertion that reads the literal keys from `keyof typeof moduleFixtures`.
- `seed.ts`: supplies the `SeedOutcome` type.
- `furnished.scenario.ts`: not referenced in this file's code, so no interaction is visible here.

## Notes
- The table is generated. Entries come from the `moduleFixture` export of each `scenarios/<module>.ts`, collected into `./module-fixtures.generated`. To add or remove a module's entry, add or delete its file; the table is not edited here.
- `satisfies` is used instead of a type annotation. An annotation would widen the keys to `string` and break `apply.ts`'s `keyof typeof moduleFixtures` assertion.
- `baselineModuleFixtures` widens `moduleFixtures` to `Record<string, ModuleFixtureEntry>` internally. The `satisfies`-preserved type is a union of each entry's own literal shape, which can't be filtered on `baseline` directly.
- Because a missing `after` name is ignored, an entry keeps working if the entry it waited for is deleted.
