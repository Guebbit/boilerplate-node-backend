---
source: scripts/docs/module-descriptor.ts
source_sha256: b56eaaaee161f277f508041deebfdc3d58a171bf0a135cfcb871639c33e491ce
context_sha256: 2dc36731761297edad825ea8b93638e8d631bb9f1aabe7244f456742ec1d8605
generated_at: 2026-12-29T05:53:42.452320+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/module-descriptor.ts

## Purpose
This file is the single typed reader for a module's `module.yaml`. The docs generator that colours the module graph and the cross-cutting descriptor test both use it. Sharing one parser stops two hand-rolled parses from drifting apart when a field is added.

## Key elements
- `TIERS` / `Tier`: the allowed tiers, `empty`, `core` and `shop`. They are written in `tags` as `tier:<tier>`.
- `FLOORS` / `Floor`: the module-map floors, top first. They are `people` ("People and access") and `platform` ("Platform"). Each has a `heading` and a `hint`. A fork adds its own floors here.
- `tierOfTags(tags)`: returns the tier named by the tags. It returns `undefined` if there is no `tier:` tag, more than one, or an unknown value.
- `moduleDescriptorSchema`: a strict zod object, so extra keys are rejected. Its fields are:
  - `summary`
  - `subdomain` (`core`, `supporting` or `generic`)
  - `floor` (optional)
  - `dependsOn` (a list of strings)
  - `tags`, which must carry exactly one tier tag
  - `rateLimits` (optional), validated with `rateLimitsBlockSchema`
  - `jobs` (optional), validated with `jobsBlockSchema`
- `ModuleDescriptor`: the inferred type of the schema.
- `tierOf(descriptor)`: returns the tier of an already-validated descriptor. It throws if the tags don't name a single tier.
- `readModuleDescriptor(path)`: reads and YAML-parses one file, then validates it against the schema. It throws on a mismatch.
- `readAllModuleDescriptors(modulesRoot)`: returns a `Record` keyed by folder name for every folder that has a `module.yaml`, in alphabetical order.

## Relationships
- Imports `modulesWith` from `scripts/modules-on-disk.ts` to find which module folders contain a `module.yaml`.
- Imports `jobsBlockSchema` from `src/infrastructure/config/shared-rules/jobs.ts` and `rateLimitsBlockSchema` from `src/infrastructure/config/shared-rules/rate-limits.ts`. These define the shapes of the `jobs` and `rateLimits` blocks.
- The docs scripts (`generate-module-graph.ts`, `module-catalog.ts`, `module-map.ts`) are graph neighbors. The header comment says the docs generator that colours the module graph is a consumer.
- Tests that exercise it include `tests/cross-cutting/module-descriptors.test.ts` and `tests/unit/scripts/docs/module-descriptor.test.ts`. The module-map, plan and new-module tests are also neighbors.

## Notes
- `floor` is optional so a fork's modules keep parsing. A module without it is drawn under "No floor yet".
- The comments say `.dependency-cruiser.cjs`'s `core-cannot-reach-shop` rule enforces the core/shop line from the tier tag, fail-closed.
- Tags other than the tier tag are free-form and informational. Nothing reads them.
- The comments say `npm run regenerate` writes `rate-limits.generated.ts` and `jobs.generated.ts` from the `rateLimits` and `jobs` blocks.
