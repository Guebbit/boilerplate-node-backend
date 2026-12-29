---
source: scripts/docs/module-descriptor.ts
source_sha256: b56eaaaee161f277f508041deebfdc3d58a171bf0a135cfcb871639c33e491ce
context_sha256: 2dc36731761297edad825ea8b93638e8d631bb9f1aabe7244f456742ec1d8605
generated_at: 2026-12-29T05:07:18.755697+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/module-descriptor.ts

## Purpose
Provides a single typed reader for a module's `module.yaml`. The docs generator that colours the module graph and the cross-cutting descriptor test both use it, so neither needs its own parse of the file. Each module's self-description lives here as one zod schema.

## Key elements
- `TIERS` / `Tier`: the allowed tiers (`empty`, `core`, `shop`), written in `tags` as `tier:<tier>`.
- `FLOORS` / `Floor`: the floors of the docs module map, top first. They are `people` ("People and access") and `platform` ("Platform"). Each has a heading and a hint. A fork adds its own floors here.
- `tierOfTags(tags)`: returns the tier named by exactly one `tier:` tag. It returns `undefined` if there is none, more than one, or an unknown value.
- `moduleDescriptorSchema`: a strict zod object with these fields:
  - `summary`
  - `subdomain` (`core`, `supporting` or `generic`)
  - optional `floor`
  - `dependsOn`
  - `tags`, which must carry exactly one valid tier tag
  - optional `rateLimits`, validated by `rateLimitsBlockSchema`
  - optional `jobs`, validated by `jobsBlockSchema`
- `ModuleDescriptor`: the type inferred from the schema.
- `tierOf(descriptor)`: returns a descriptor's tier. It throws if the tags name no single tier, which the schema already refuses.
- `readModuleDescriptor(path)`: reads a YAML file and validates it against the schema. It throws on a mismatch.
- `readAllModuleDescriptors(modulesRoot)`: returns a `Record` of descriptors keyed by folder name. It covers every folder that has a `module.yaml`, found through `modulesWith`, in alphabetical order.

## Relationships
- Imports `modulesWith` from `scripts/modules-on-disk.ts` to find module folders.
- Imports `jobsBlockSchema` from `shared-rules/jobs.ts` and `rateLimitsBlockSchema` from `shared-rules/rate-limits.ts` in `src/infrastructure/config`. These define the shapes of the `jobs` and `rateLimits` blocks.
- The docs generators `generate-module-graph.ts`, `module-catalog.ts` and `module-map.ts` are close neighbours. They use it as the source for module tiers, floors and summaries.
- Tests cover the schema and helpers: `tests/unit/scripts/docs/module-descriptor.test.ts` and `tests/cross-cutting/module-descriptors.test.ts`, which checks that every real descriptor is well-formed.
- The other neighbours (`scripts/contracts/root-assembly.ts`, `scripts/scaffold/options.ts`, `tests/support/mailer-templates.ts`, and the module-map, new-module and scaffold-plan tests) are also connected through the dependency graph. The file itself does not show how they use it.

## Notes
- The schema is `.strict()`. An unknown key in `module.yaml` is an error.
- `floor` is optional so a fork's modules keep parsing. A module without one is drawn under "No floor yet".
- The `tier:` tag drives the core/shop wall. The source says `.dependency-cruiser.cjs`'s `core-cannot-reach-shop` rule reads it, fail-closed. Other tags are free-form and nothing reads them.
- `rateLimits` and `jobs` are the data from which `npm run regenerate` writes `rate-limits.generated.ts` and `jobs.generated.ts` in each module.
