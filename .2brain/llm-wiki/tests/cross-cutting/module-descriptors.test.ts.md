---
source: tests/cross-cutting/module-descriptors.test.ts
source_sha256: f0718d4a0188b28dd4b3c950f4896b0927c3a9b1d92a891196e0cc760e6416dc
context_sha256: 254eac06ffbe2d3654eb3759ac153dac368a5ce1ac8d45060c45115643e58f3c
generated_at: 2026-12-19T04:42:17.814305+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/module-descriptors.test.ts

## Purpose
A cross-cutting test that checks that every `dependsOn` entry in each module's descriptor file names a module that actually exists. Other descriptor hygiene, such as presence and strict schema, is not checked here. Per the file's header comment, those checks fail `npm run check:contracts` through the module-graph step.

## Key elements
- `moduleNames`: the sorted names of all directories directly under `MODULES_ROOT`. It is read from disk with `readdirSync`, not from the module registry. A descriptor is required whether or not the module is enabled.
- `describe.each(moduleNames)(...)`: generates one suite per module, titled with the module name followed by its descriptor file name.
- `it('names only real modules')`: reads the module's descriptor, found under `<MODULES_ROOT>/<name>/`, with `readModuleDescriptor`. It then expects each `dependsOn` entry to be in `moduleNames`.

## Relationships
- `scripts/docs/module-descriptor.ts`: supplies `readModuleDescriptor`, which parses a descriptor file and returns an object with `dependsOn`.
- `tests/support/paths.ts`: supplies `MODULES_ROOT` through the `@tests/paths` alias. It is the directory scanned for module folders and descriptors.

## Notes
- Every directory under `MODULES_ROOT` is treated as a module. A directory with no descriptor makes `readModuleDescriptor` run against a missing file. This file does not handle that case itself.
- `toSorted()` is used, so the runtime must support it (Node 20 or later).
- `describe`, `it` and `expect` are used as globals and are not imported.
