---
source: scripts/contracts/frontend-links-bundle.ts
source_sha256: c40cd8881614877adeb78e8344938226507eb4d149912d156785309e47da26a1
context_sha256: 4684bede1993befbf2fa60234860b43adace00c508a575bc444fba90bfcc8ece
generated_at: 2026-12-24T04:16:17.275399+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/frontend-links-bundle.ts

## Purpose
A `tsx` script that generates `shared/rules/frontend-links.generated.yaml` from a root YAML file plus one `frontend-links.yaml` fragment per module. It runs via `npm run regenerate`, and `--check` mode verifies that the committed file isn't stale. The generated file is read at boot by every backend, by the frontend's router test, and by the PHP twin.

## Key elements
- `OUTPUT_FILE`: the path `shared/rules/frontend-links.generated.yaml` under `REPO_ROOT`.
- Top-level `writeOrCheck(...)` call: runs on import and has no exports. It passes the output path and the result of `assembleFrontendLinks({ rootFile, modulesRoot })`. The root file is `shared/rules/frontend-links.root.yaml`. The call also passes the label `'its fragments'` and the regenerate command `'npm run regenerate'`.

## Relationships
- `./frontend-links-assembly`: provides `assembleFrontendLinks`, which merges the root file with the module fragments. The header names it as the proof that each fragment is owned correctly.
- `./generated-file`: provides `writeOrCheck`, which writes the output or, under `--check`, compares against it.
- `../modules-on-disk`: provides `REPO_ROOT` and `MODULES_ROOT`, which locate the root file, the output and the module fragments.

## Notes
- Fragment ownership: the module that owns the page a link or staff row points at declares it. If no module owns the page, the module that reads it declares it. The row is declared in that module's own `frontend-links.yaml`, so it goes away with the module.
- The file is deliberately kept out of `bundle-registry.ts`, for the same reason as `./authorization-roles-bundle`. The frontend and the PHP twin read the generated file too.
- The header's `@see` points to the section "the-seven-bundles" of a contract-fragmentation doc. See `scripts/contracts/fragments.ts` for related fragment handling.
