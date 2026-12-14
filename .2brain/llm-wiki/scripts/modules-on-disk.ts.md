---
source: scripts/modules-on-disk.ts
source_sha256: d65a2046f2869acc55c00bccd34073a88980455085b9fa84ff24953966703d09
context_sha256: 9d8a74e711b50fe7f0a1884e966868438f67f2ec394c2bcbe832cbad3627daf0
generated_at: 2026-12-14T07:20:06.224017+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/modules-on-disk.ts

## Purpose
Single source of truth for where the repo and its modules live on disk. Build scripts that need "each module that ships X" (a contract fragment, a probe list, a descriptor) call this file instead of each walking `src/modules` in their own way.

## Key elements
- `REPO_ROOT` — the repo root, resolved one level up from `scripts/`.
- `MODULES_ROOT` — the real `src/modules` directory (`REPO_ROOT/src/modules`).
- `modulesWith(modulesRoot, file)` — lists the immediate subdirectories of `modulesRoot` that contain `file` (a file or folder name relative to the module, such as `openapi.yaml` or `tests`). Returns module names sorted alphabetically.

## Relationships
The neighbors listed are in the dependency graph, but the file itself imports only `node:fs` and `node:path`. The neighbors, including the contract assembly and bundle scripts under `scripts/contracts/` (such as `build-bundles.ts`, `bundle-registry.ts`, `asyncapi-bundles.ts`, the authorization, cookies and frontend-links assemblies), `scenarios/rate-limits.ts`, and `scripts/audit/code-shape/scripts/generate-shallow-candidates.ts`, sit on the consuming side of the graph. The code only supports the stated intent that build steps use it for module discovery. Which neighbor uses which export is not visible from this file.

## Notes
- `modulesWith` takes the modules root as a parameter instead of using `MODULES_ROOT`, so tests can point it at a scratch tree.
- Results are alphabetical only. Callers that want a narrative order pass them to `orderSections`, which is defined elsewhere.
- Only directories directly under `modulesRoot` count as modules. Presence is checked with `existsSync`, so `file` can be a file or a folder.
