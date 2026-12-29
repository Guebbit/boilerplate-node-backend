---
source: scripts/modules-on-disk.ts
source_sha256: d65a2046f2869acc55c00bccd34073a88980455085b9fa84ff24953966703d09
context_sha256: d4321e210e91e48dcf47a674e45d0344ba286fb049d4d401370ea306af435d7a
generated_at: 2026-12-29T05:54:24.485262+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/modules-on-disk.ts

## Purpose
Single place where build scripts ask "where is the repo and which modules ship X on disk?". Build steps that need "each module that ships X" (a contract fragment, a probe list, a descriptor) call this file instead of each walking `src/modules` their own way.

## Key elements
- `REPO_ROOT` — absolute path to the repo root, resolved one level up from `scripts/`.
- `MODULES_ROOT` — the real `src/modules` directory (`REPO_ROOT/src/modules`).
- `modulesWith(modulesRoot, file)` — lists the module folder names under `modulesRoot` that contain `file` (a file or folder relative to the module, e.g. `openapi.yaml`, `tests`). It keeps only directory entries, checks existence with `existsSync`, and returns names sorted alphabetically.

## Relationships
The neighbor scripts under `scripts/contracts/` (alert-rules, authorization, authorization-roles, cookies, client-collections, asyncapi bundles and section fragments, `build-bundles.ts`, `bundle-registry.ts`, `check-asyncapi-breaking.ts`) and `scripts/audit/code-shape/scripts/generate-shallow-candidates.ts` are linked to it in the dependency graph. They are the kind of build steps the module header describes, which discover modules carrying a given file. The file itself imports only `node:fs` and `node:path`.

## Notes
- `modulesWith` takes the modules root as a parameter, not a hard-coded path, so tests can point it at a scratch tree.
- Results are alphabetical only. Callers that need a narrative order are expected to pass them to `orderSections`, which is not defined here.
- `REPO_ROOT` uses `__dirname`, so it depends on the file living directly in `scripts/`.
