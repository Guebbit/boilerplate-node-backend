---
source: tests/cross-cutting/module-descriptors.test.ts
generated_at: 2026-12-14T12:57:50.143677+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/module-descriptors.test.ts

## Purpose
A cross-cutting test that checks every module's `module.yaml` descriptor only lists real modules in its `dependsOn`. Other descriptor checks, such as presence and strict schema, are not done here. They fail `npm run check` through the module-graph step.

## Key elements
- `moduleNames`: a sorted list of every directory directly under `MODULES_ROOT`, read from disk with `readdirSync`. It does not come from the module registry, because a descriptor is required whether or not the module is enabled.
- `describe.each(moduleNames)`: generates one suite per module, titled with the module name followed by `/module.yaml`.
- `'names only real modules'`: the single test per suite. It reads the module's `module.yaml` under `MODULES_ROOT` with `readModuleDescriptor` and expects each `dependsOn` entry to be in `moduleNames`.

## Relationships
- `scripts/docs/module-descriptor.ts`: provides `readModuleDescriptor`, which parses each descriptor file and returns the `dependsOn` list.
- `tests/support/paths.ts`: provides `MODULES_ROOT` (imported through the `@tests/paths` alias), the directory scanned for modules and used to build descriptor paths.

## Notes
- Every directory under `MODULES_ROOT` counts as a module, so a stray non-module directory would become a suite and a valid `dependsOn` target.
- Sibling names are matched against folder names, not registry entries.
- `describe`, `it`, and `expect` are used as globals, with no import.
