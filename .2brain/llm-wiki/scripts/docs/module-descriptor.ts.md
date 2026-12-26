---
source: scripts/docs/module-descriptor.ts
source_sha256: d74df48661ddd6bf62810a0b99712fd44098baa4bae25862d1cb5a5417260b58
context_sha256: 1e96938d60edd9fdd662973bb30ed48eb2b6094a70c50f8b999705419d81d255
generated_at: 2026-12-24T23:21:31.468237+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/module-descriptor.ts

## Purpose
Provides one typed reader for a module's `module.yaml`. The docs generator that colours the module graph and the cross-cutting descriptor test both use it. This keeps them from drifting apart through separate hand-rolled parses of the same file.

## Key elements
- `TIERS` / `Tier`: the allowed tiers, `empty`, `core` and `shop`. They are written in `tags` as `tier:<tier>`.
- `tierOfTags(tags)`: returns the tier named by the `tier:` tags. It returns `undefined` if there are none, more than one, or an unknown tier.
- `moduleDescriptorSchema`: a strict zod schema (extra keys are rejected) with these fields:
  - `summary`: a string.
  - `subdomain`: one of `core`, `supporting` or `generic`.
  - `dependsOn`: an array of strings.
  - `tags`: an array of strings that must carry exactly one valid tier tag. This is enforced with a `refine`.
  - `rateLimits`: optional, validated by `rateLimitsBlockSchema`.
  - `jobs`: optional, validated by `jobsBlockSchema`.
- `ModuleDescriptor`: the type inferred from the schema.
- `tierOf(descriptor)`: returns the module's `Tier`. It throws if the tags name no single tier, which the schema normally rules out earlier.
- `readModuleDescriptor(path)`: reads a YAML file, parses it and validates it against the schema. It throws on mismatch.
- `readAllModuleDescriptors(modulesRoot)`: returns a `Record` keyed by folder name. It has one entry for each folder that contains a `module.yaml`, in alphabetical order. Discovery goes through `modulesWith`.

## Relationships
- `scripts/modules-on-disk.ts` supplies `modulesWith`, which finds the module folders that have a `module.yaml`.
- `src/infrastructure/config/shared-rules/rate-limits.ts` supplies `rateLimitsBlockSchema`.
- `src/infrastructure/config/shared-rules/jobs.ts` supplies `jobsBlockSchema`.
- `scripts/docs/generate-module-graph.ts` is the docs generator that the file's header comment names as a consumer.
- `tests/cross-cutting/module-descriptors.test.ts` is the cross-cutting test that the header comment names as a consumer.
- The other neighbors are not imported here. They sit in the same descriptor/docs graph: `scripts/docs/module-catalog.ts`, `scripts/contracts/root-assembly.ts`, `scripts/scaffold/options.ts`, `scenarios/rate-limits.ts`, `tests/support/mailer-templates.ts`, and the unit tests `tests/unit/scripts/docs/module-descriptor.test.ts`, `tests/unit/scripts/modules/new-module-needs-nothing.test.ts` and `tests/unit/scripts/scaffold/plan.test.ts`.

## Notes
- The `core-cannot-reach-shop` rule in `.dependency-cruiser.cjs` reads the tier tag and enforces the core/shop boundary. It fails closed when the tier is missing.
- Tags other than the tier tag are free-form and informational. Nothing reads them.
- Per the schema's comments, `npm run regenerate` writes `<module>/rate-limits.generated.ts` and `<module>/jobs.generated.ts` from the `rateLimits` and `jobs` blocks.
- The `refine` message uses zod's deprecated `message` option, with an eslint-disable comment explaining why.
