---
source: scripts/contracts/frontend-links-bundle.ts
source_sha256: c40cd8881614877adeb78e8344938226507eb4d149912d156785309e47da26a1
context_sha256: 4684bede1993befbf2fa60234860b43adace00c508a575bc444fba90bfcc8ece
generated_at: 2026-12-19T06:03:11.708891+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/frontend-links-bundle.ts

## Purpose
A `tsx` script that generates `shared/rules/frontend-links.generated.yaml` by combining a root file with one fragment per module. It runs through `npm run regenerate`. With `--check`, it only verifies that the committed file isn't stale. The generated file is read at boot by every backend, by the frontend's router test, and by the PHP twin.

## Key elements
- `OUTPUT_FILE`: the path `shared/rules/frontend-links.generated.yaml`, resolved from `REPO_ROOT`.
- Top-level `writeOrCheck(...)` call: the file's only action. It runs on import and has no exports. It passes `OUTPUT_FILE`, the YAML text from `assembleFrontendLinks`, the label `'its fragments'`, and the regenerate command `'npm run regenerate'`.
- `assembleFrontendLinks({ rootFile, modulesRoot })`: called with `shared/rules/frontend-links.root.yaml` and `MODULES_ROOT`.

## Relationships
- `./frontend-links-assembly`: provides `assembleFrontendLinks`, which merges the root file with the per-module fragments. The header comment names it as the proof for the fragment rule.
- `./generated-file`: provides `writeOrCheck`, which writes the output or, under `--check`, compares against the committed file. It uses the label and the `npm run regenerate` hint, presumably in its staleness message.
- `../modules-on-disk`: provides `REPO_ROOT` and `MODULES_ROOT`, the base paths for the input and output files.

## Notes
- Fragment ownership: the module that owns the page a link or staff row points at declares it in its own `frontend-links.yaml`. If no module owns the page, the module that reads it does. The row therefore goes away with the module.
- This bundle is deliberately not part of `bundle-registry.ts`, for the same reason as `./authorization-roles-bundle`: the frontend and the PHP twin also read the output.
- The header comment points to `the-seven-bundles` in the contract-fragmentation docs for background. Per the reviewer's suggestion, `scripts/contracts/fragments.ts` may be the related file to check.
