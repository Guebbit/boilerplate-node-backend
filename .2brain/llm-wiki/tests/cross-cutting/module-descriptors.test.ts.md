---
source: tests/cross-cutting/module-descriptors.test.ts
source_sha256: f0718d4a0188b28dd4b3c950f4896b0927c3a9b1d92a891196e0cc760e6416dc
context_sha256: 254eac06ffbe2d3654eb3759ac153dac368a5ce1ac8d45060c45115643e58f3c
generated_at: 2026-12-25T00:44:32.836056+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/module-descriptors.test.ts

## Purpose
A cross-cutting test that checks every module's descriptor file lists only real modules in its `dependsOn`. Other descriptor hygiene checks (descriptor present, strict schema) are not tested here. Per the file's header comment, those fail `npm run check:contracts` through the module-graph step.

## Key elements
- `moduleNames`: the module folder names under `MODULES_ROOT`. It is built with `readdirSync`, keeps directories only, and sorts the names with `toSorted()`. It reads from disk instead of the registry, so the check applies whether or not a module is enabled.
- `describe.each(moduleNames)`: creates one suite per module, titled `<name>/module.yaml`.
- `it('names only real modules')`: reads the module's `module.yaml` under `MODULES_ROOT` with `readModuleDescriptor`. For each entry in `dependsOn`, it expects `moduleNames` to contain that entry.

## Relationships
- `scripts/docs/module-descriptor.ts`: provides `readModuleDescriptor`, which parses each `module.yaml` and returns the `dependsOn` list.
- `tests/support/paths.ts`: provides `MODULES_ROOT` (imported through the `@tests/paths` alias), the directory scanned for module folders.

## Notes
- A module folder without a `module.yaml` is not handled by this test. `readModuleDescriptor` is called on every directory, so a missing descriptor will fail here with whatever error the reader throws.
- Any directory directly under `MODULES_ROOT` is treated as a module.
