---
source: scripts/contracts/frontend-links-bundle.ts
source_sha256: 1e5f53c9d1de142e84fc6924389991997a080e832e2882a3e09173d9d70bae6b
context_sha256: 4684bede1993befbf2fa60234860b43adace00c508a575bc444fba90bfcc8ece
generated_at: 2026-12-14T07:11:04.930255+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/frontend-links-bundle.ts

## Purpose
A `tsx` script that generates `shared/rules/frontend-links.generated.yaml` from a root file plus one `frontend-links.yaml` fragment per module. A module that reads a link or staff page declares it in its own fragment, so the row never outlives the module. It is run via `npm run regenerate`, and with `--check` it asserts that the committed file is not stale. The generated file is read by every backend at boot and by the frontend's router test.

## Key elements
- `OUTPUT_FILE`: the path `shared/rules/frontend-links.generated.yaml` under `REPO_ROOT`.
- Top-level `writeOrCheck(...)` call: assembles the links with `assembleFrontendLinks({ rootFile, modulesRoot })` and writes the result to `OUTPUT_FILE`, or compares it under `--check`.
  - The root file is `shared/rules/frontend-links.root.yaml`.
  - The modules directory is `MODULES_ROOT`.
  - The last two arguments are `'its fragments'` and `'npm run regenerate'`.

## Relationships
- `./frontend-links-assembly`: provides `assembleFrontendLinks`, which merges the root file and the module fragments. The header names it as the proof that fragments work.
- `./generated-file`: provides `writeOrCheck`, which handles the write-versus-`--check` behavior.
- `../modules-on-disk`: provides `REPO_ROOT` and `MODULES_ROOT`.

## Notes
- This bundle is deliberately kept out of `bundle-registry.ts`, for the same reason as `./authorization-roles-bundle`: the frontend and the PHP twin also read the file.
- The script runs on import and exports nothing.
