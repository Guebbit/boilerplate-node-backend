---
source: tests/cross-cutting/module-descriptors.test.ts
source_sha256: f1cc549d03e08543d7f177b2974ea1183f8f1ba5613417883557105133ff3d45
context_sha256: 254eac06ffbe2d3654eb3759ac153dac368a5ce1ac8d45060c45115643e58f3c
generated_at: 2026-12-14T08:30:16.228828+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/module-descriptors.test.ts

## Purpose
A cross-cutting test that checks every module's descriptor file only lists real modules in its `dependsOn`. Other descriptor hygiene (presence, strict schema) is not tested here. It fails `npm run check` through the module-graph step instead.

## Key elements
- `moduleNames`: sorted names of every directory under `MODULES_ROOT`, read from disk with `readdirSync` rather than from the module registry. A descriptor is required whether or not the module is enabled.
- `describe.each(moduleNames)`: generates one suite per module, titled `<name>/module.yaml`.
- `'names only real modules'`: reads the module's descriptor at `<MODULES_ROOT>/<name>/` with `readModuleDescriptor`, then asserts each `dependsOn` entry is contained in `moduleNames`.

## Relationships
- `scripts/docs/module-descriptor.ts`: provides `readModuleDescriptor`, which parses each descriptor and returns its `dependsOn`.
- `tests/support/paths.ts`: provides `MODULES_ROOT` (imported via the `@tests/paths` alias), the directory that is scanned and used to build descriptor paths.

## Notes
- Every directory under `MODULES_ROOT` is treated as a module, and its descriptor is read unconditionally. A directory without one would make `readModuleDescriptor` fail rather than be skipped. The file doesn't show how that failure surfaces.
- The valid-name set is the directory listing itself, so a dependency counts as real if a folder with that name exists.
