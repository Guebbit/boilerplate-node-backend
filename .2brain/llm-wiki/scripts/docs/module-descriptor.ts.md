---
source: scripts/docs/module-descriptor.ts
generated_at: 2026-12-19T04:30:28.510036+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/module-descriptor.ts

## Purpose
Provides one typed reader and validator for a module's descriptor file (named `module.yaml` in the code). It's shared by the docs generator that colours the module graph and the cross-cutting test that checks every descriptor. This avoids a second hand-rolled parse that would drift when one side adds a field.

## Key elements
- `TIERS` / `Tier`: the allowed tiers, `'empty' | 'core' | 'shop'`. A module declares its tier in `tags` as `tier:<tier>`.
- `tierOfTags(tags)`: returns the tier named by the `tier:` tags. It returns `undefined` if there is no tier tag, more than one, or an unknown value.
- `moduleDescriptorSchema`: a strict zod schema with these fields:
  - `summary`: a string.
  - `subdomain`: one of `core`, `supporting` or `generic`.
  - `dependsOn`: an array of strings.
  - `tags`: an array of strings, refined so it must carry exactly one valid tier tag.
  - `rateLimits`: optional, validated by `rateLimitsBlockSchema`.
  - `jobs`: optional, validated by `jobsBlockSchema`.
- `ModuleDescriptor`: the type inferred from the schema.
- `tierOf(descriptor)`: returns the module's `Tier`. It throws if the tags name no single tier, which the schema should already have rejected.
- `readModuleDescriptor(path)`: reads a descriptor YAML file and parses it with the schema. It throws on mismatch.
- `readAllModuleDescriptors(modulesRoot)`: returns a `Record<folderName, ModuleDescriptor>` for every folder under `modulesRoot` that has a descriptor file, in alphabetical order.

## Relationships
- Imports `modulesWith` from `scripts/modules-on-disk.ts` to find which module folders contain a descriptor file.
- Imports `jobsBlockSchema` from `src/infrastructure/config/shared-rules/jobs.ts` and `rateLimitsBlockSchema` from `src/infrastructure/config/shared-rules/rate-limits.ts`. These supply the shapes of the optional `jobs` and `rateLimits` blocks.
- Consumed by the docs tooling (`generate-module-graph.ts`, `module-catalog.ts`) and by `tests/cross-cutting/module-descriptors.test.ts`, as the module header describes. It is exercised directly by `tests/unit/scripts/docs/module-descriptor.test.ts`.
- Other neighbors in the graph (`scripts/contracts/root-assembly.ts`, `scripts/scaffold/options.ts`, `scenarios/rate-limits.ts`, `tests/support/mailer-templates.ts`, and the scaffold and new-module tests) are related through the dependency graph. The file itself shows no direct interaction with them.

## Notes
- The schema is `.strict()`, so an unknown key in a descriptor is an error.
- The tier tag is fail-closed. The file's comments say `.dependency-cruiser.cjs`'s `core-cannot-reach-shop` rule uses it to enforce the core/shop boundary. All other tags are free-form and informational.
- Per the comments, `npm run regenerate` turns `rateLimits` and `jobs` into `<module>/rate-limits.generated.ts` and `<module>/jobs.generated.ts`.
- `readAllModuleDescriptors` takes the modules root as a parameter, so tests can point it at a scratch copy instead of the real `src/modules`.
