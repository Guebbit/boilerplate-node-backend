---
source: scenarios/module-fixtures.ts
source_sha256: 063020070e311f53743a99209eecf3ce2716a3544b8de0ba4b519344f1bdf0af
context_sha256: edda13062ce2f9a88a031757c84c5492c57ddc97f35211a8022b3d9d48f3d147
generated_at: 2026-12-14T07:03:03.850400+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/module-fixtures.ts

## Purpose
Holds the per-module fixture table: the rows that exist before anybody uses the app. It is kept separate from `scenarios/index.ts` so that `blank.ts` can read it too without the two files importing each other. `index.ts` builds both `blank` and `furnished` from these entries.

## Key elements
- `ModuleFixtureEntry` (interface): one table entry.
  - `seed()` seeds the module's fixtures and returns `Promise<SeedOutcome[]>`.
  - `after?` lists other entries this one's write depends on.
  - `baseline?` marks entries that `blank` also seeds, for rows a spec cannot create itself.
- `moduleFixtures`: the table itself. It comes from `moduleFixtureTable` in `./module-fixtures.generated` and is typed with `satisfies Record<string, ModuleFixtureEntry>`.
- `asWaveEntries(entries)`: converts a `moduleFixtures`-like table (or a subset) into `Record<string, WaveEntry<SeedOutcome[]>>`. Each entry's `seed` becomes `run`, and `after` is carried over. The result is the input format for `./waves`'s `runInWaves` and `waveOrder`.
- `baselineModuleFixtures()`: returns only the entries with `baseline` set.

## Relationships
- `./waves`: supplies the `WaveEntry` type that `asWaveEntries` targets. It also defines what an `after` name missing from the table means: the name is ignored.
- `scenarios/blank.ts`: reads this table through `baselineModuleFixtures()` and `asWaveEntries`, rather than keeping its own copy of the baseline entries.
- `scenarios/index.ts`: builds `blank` and `furnished` from these entries.
- `scenarios/apply.ts`: has a compile-time assertion that reads the literal keys via `keyof typeof moduleFixtures`.
- `scenarios/seed.ts`: supplies the `SeedOutcome` type.
- `scenarios/furnished.scenario.ts`: no interaction is visible in this file.

## Notes
- The table is generated. Entries are collected from the `moduleFixture` export of each `scenarios/<module>.ts`, so adding or deleting a module file adds or removes its entry. Do not list entries by hand here.
- `satisfies` is used instead of a type annotation so the literal keys are kept. An annotation would widen them to `string` and break the `keyof typeof moduleFixtures` assertion in `apply.ts`.
- `baselineModuleFixtures` deliberately widens `moduleFixtures` to `Record<string, ModuleFixtureEntry>` before filtering. The literal per-entry types do not all carry the `baseline` field.
- An `after` name that is absent from the table is ignored, so an entry still works after the entry it waited for is deleted.
