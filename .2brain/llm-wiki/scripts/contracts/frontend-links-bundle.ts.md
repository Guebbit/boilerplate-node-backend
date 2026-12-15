---
source: scripts/contracts/frontend-links-bundle.ts
source_sha256: 1e5f53c9d1de142e84fc6924389991997a080e832e2882a3e09173d9d70bae6b
context_sha256: 4684bede1993befbf2fa60234860b43adace00c508a575bc444fba90bfcc8ece
generated_at: 2026-12-14T10:00:30.723376+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/frontend-links-bundle.ts

## Purpose
A `tsx` script that generates `shared/rules/frontend-links.generated.yaml` from a root file plus one fragment per module. It runs via `npm run regenerate`. With `--check`, it verifies the committed file is not stale. Backends read the generated file at boot, and the frontend's router test walks it.

## Key elements
- `OUTPUT_FILE`: path to `shared/rules/frontend-links.generated.yaml`, built from `REPO_ROOT`.
- Top-level call to `writeOrCheck(...)`: the script's only action. It writes the assembled YAML, or under `--check` compares it with the committed file. The last two arguments are the label `'its fragments'` and the regenerate command `'npm run regenerate'`.
- Assembly input: `assembleFrontendLinks({ rootFile, modulesRoot })`. `rootFile` is `shared/rules/frontend-links.root.yaml` and `modulesRoot` is `MODULES_ROOT`.

## Relationships
- `./frontend-links-assembly`: provides `assembleFrontendLinks`, which merges the root file with the per-module fragments found under `modulesRoot`. Per the header comment, that module is the proof that a row never outlives its module.
- `./generated-file`: provides `writeOrCheck`, which handles both the write and the `--check` staleness comparison.
- `../modules-on-disk`: provides `REPO_ROOT` and `MODULES_ROOT`, used to locate the output, the root file, and the module fragments.

## Notes
- It is deliberately kept out of `bundle-registry.ts`, for the same reason as `./authorization-roles-bundle`: the frontend and the PHP twin also read this file.
- A module that reads a link or staff page declares it in its own fragment file rather than in the root file.
- The header comment points to `scripts/contracts/fragments.ts` for background on the bundles.
