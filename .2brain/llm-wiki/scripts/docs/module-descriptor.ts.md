---
source: scripts/docs/module-descriptor.ts
source_sha256: d74df48661ddd6bf62810a0b99712fd44098baa4bae25862d1cb5a5417260b58
context_sha256: 1e96938d60edd9fdd662973bb30ed48eb2b6094a70c50f8b999705419d81d255
generated_at: 2026-12-14T10:07:43.193898+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/module-descriptor.ts

## Purpose
Provides a single typed reader and Zod schema for a module's descriptor file. It is shared by the docs generator (which colours the module graph) and the cross-cutting descriptor test, so the two never drift into separate hand-rolled parses of the same file.

## Key elements
- `TIERS` / `Tier`: the allowed tiers, `empty`, `core` and `shop`. A module names its tier in `tags` as `tier:<tier>`.
- `tierOfTags(tags)`: returns the tier named by the `tier:` tags. It returns `undefined` if there are none, more than one, or an unknown value.
- `moduleDescriptorSchema`: a strict Zod object with these fields:
  - `summary`
  - `subdomain` (`core`, `supporting` or `generic`)
  - `dependsOn`
  - `tags`, refined to carry exactly one valid tier tag
  - optional `rateLimits`, validated by `rateLimitsBlockSchema`
  - optional `jobs`, validated by `jobsBlockSchema`
- `ModuleDescriptor`: the type inferred from the schema.
- `tierOf(descriptor)`: returns the module's tier and throws if the tags don't name exactly one tier.
- `readModuleDescriptor(path)`: reads and parses one YAML file and validates it against the schema. It throws on a mismatch.
- `readAllModuleDescriptors(modulesRoot)`: returns a `Record<folderName, ModuleDescriptor>` for every folder under `modulesRoot` that contains a descriptor file, in alphabetical order.

## Relationships
- `scripts/modules-on-disk.ts`: supplies `modulesWith`, which `readAllModuleDescriptors` uses to find module folders.
- `src/infrastructure/config/shared-rules/rate-limits.ts` and `jobs.ts`: supply `rateLimitsBlockSchema` and `jobsBlockSchema`, which the schema embeds.
- `scripts/docs/generate-module-graph.ts` and `scripts/docs/module-catalog.ts`: docs-side consumers of descriptor data.
- `tests/cross-cutting/module-descriptors.test.ts` and `tests/unit/scripts/docs/module-descriptor.test.ts`: tests for descriptor validity and this module.
- `scripts/contracts/root-assembly.ts`, `scripts/scaffold/options.ts`, `scenarios/rate-limits.ts` and the other listed tests are graph neighbors, but this file does not show how they use it.

## Notes
- The schema is `.strict()`, so an unknown key in the descriptor is a validation error.
- The tier tag is read by `.dependency-cruiser.cjs`'s `core-cannot-reach-shop` rule, which enforces the core/shop boundary and fails closed when the tier is missing or ambiguous. Other tags are free-form and informational.
- `tierOf` expects a descriptor that has already passed the schema. Its throw is a backstop.
- The schema's `refine` passes `message` with an eslint-disable comment, because zod 4 still accepts `message`.
