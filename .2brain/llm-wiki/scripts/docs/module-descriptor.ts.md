---
source: scripts/docs/module-descriptor.ts
generated_at: 2026-12-14T07:18:12.176905+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/module-descriptor.ts

## Purpose
Provides a single typed reader for a module's descriptor file (the `module.yaml` inside each module folder). The docs generator that colours the module graph and the cross-cutting descriptor test both use it, so neither needs its own hand-rolled parse that could drift when a field is added. It defines the descriptor schema, the tier helpers and the disk-reading functions.

## Key elements
- `TIERS` / `Tier`: the allowed tiers (`'empty' | 'core' | 'shop'`), written in `tags` as `tier:<tier>`.
- `tierOfTags(tags)`: returns the tier named by the tags. It returns `undefined` if there is no tier tag, more than one, or an unknown value.
- `moduleDescriptorSchema`: a strict zod object, so extra keys are rejected. Its fields are:
  - `summary` (string)
  - `subdomain` (`core` | `supporting` | `generic`)
  - `dependsOn` (string array)
  - `tags` (string array, refined to carry exactly one valid tier tag)
  - `rateLimits` (optional, validated by `rateLimitsBlockSchema`)
  - `jobs` (optional, validated by `jobsBlockSchema`)
- `ModuleDescriptor`: the type inferred from the schema.
- `tierOf(descriptor)`: returns the tier of a descriptor that has already been validated. It throws if the tags name no single tier.
- `readModuleDescriptor(path)`: reads a descriptor YAML file, parses it and validates it against the schema. It throws on a mismatch.
- `readAllModuleDescriptors(modulesRoot)`: returns a record keyed by folder name, with one entry per folder containing a descriptor file, in alphabetical order.

## Relationships
- `scripts/modules-on-disk.ts`: `readAllModuleDescriptors` calls its `modulesWith(modulesRoot, ...)` to find module folders that carry a descriptor.
- `src/infrastructure/config/shared-rules/rate-limits.ts` and `jobs.ts`: supply `rateLimitsBlockSchema` and `jobsBlockSchema`, which are embedded in the descriptor schema.
- `scripts/docs/generate-module-graph.ts` and `scripts/docs/module-catalog.ts`: docs tooling that works from module descriptors. The file's own doc comment names the graph generator as a consumer.
- `tests/cross-cutting/module-descriptors.test.ts` and `tests/unit/scripts/docs/module-descriptor.test.ts`: tests that check descriptors and this module's behaviour. The cross-cutting test is named in the file's doc comment as a consumer.
- `scripts/contracts/root-assembly.ts`, `scripts/scaffold/options.ts`, `scenarios/rate-limits.ts`, `tests/support/mailer-templates.ts`, and the scaffold and new-module tests are neighbors in the dependency graph. This file does not show how they use it.

## Notes
- The `tags` refinement is fail-closed. `.dependency-cruiser.cjs`'s `core-cannot-reach-shop` rule reads the tier from it to enforce the core/shop boundary. Tags other than the tier tag are free-form and nothing reads them.
- `rateLimits` and `jobs` are the data sources from which `npm run regenerate` writes `<module>/rate-limits.generated.ts` and `<module>/jobs.generated.ts`.
- The schema is `.strict()`, so adding a new descriptor field means editing the schema here.
- The schema's `message` option carries an eslint-disable for a deprecation, because zod 4 still accepts `message`.
- `modulesRoot` is a parameter so tests can point it at a scratch copy instead of the real `src/modules`.
