---
source: scripts/contracts/authorization-bundle.ts
source_sha256: 72786da2e941da936fdb6f3828fd6d8801d3bafe6fb2e01ca880dd34a7f889ca
context_sha256: 78313a35b7a30ccdf6f1a5a0e6d085c8bf9b643a0038ea9d88ecfb357d3415ce
generated_at: 2026-12-14T09:58:42.682803+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/authorization-bundle.ts

## Purpose
A `tsx` script that generates `shared/authorization-keys.generated.yaml`, the committed authorization bundle every backend reads at boot. It is assembled from one `authorization.yaml` fragment per module plus root and kernel residual files, so a module's rules disappear when the module is deleted. It runs via `npm run regenerate`. With `--check` it verifies that the committed file is not stale.

## Key elements
- `OUTPUT_FILE`: path to `shared/authorization-keys.generated.yaml` under `REPO_ROOT`.
- `PREFERRED_ORDER`: the preferred section order (`products`, `cart`, `orders`, … `api-keys`, `observability`). It keeps the original hand-written file's order so the PHP port's diff stays small. `core` sits between `locales` and `users`.
- Top-level `writeOrCheck(...)` call: runs on import and passes the output path, the result of `assembleAuthorizationKeys(...)`, the label `'its fragments'`, and the regenerate command `'npm run regenerate'`.
- `assembleAuthorizationKeys` options:
  - `rootFile`: `shared/contracts/authorization-keys.root.yaml`, the rules no module owns.
  - `kernelFile`: `shared/contracts/authorization-keys.kernel.yaml`, the app-level rules and sets that belong to `core`.
  - `modulesRoot`: `MODULES_ROOT`.
  - `preferred`: `PREFERRED_ORDER`.

## Relationships
- `./authorization-assembly`: provides `assembleAuthorizationKeys`, which reads the fragments and does the assembly. According to the header, the check that the bundle reads only fragments that exist lives there.
- `./generated-file`: provides `writeOrCheck`, which writes the file or, under `--check`, compares it to the committed copy.
- `../modules-on-disk`: provides `REPO_ROOT` and `MODULES_ROOT`, used to locate the output, the residual files and the module fragments.

## Notes
- This bundle is deliberately not in `scripts/contracts/bundle-registry.ts`. There, `shared` means the paired frontend holds a copy. This file is shared with a PHP twin in a repository this one cannot access and has no pairing test for.
- `PREFERRED_ORDER` is a preference, not a registry (see `scripts/contracts/section-order.ts`).
- There is no `main` function or export. The work happens as a side effect of running the script.
- Docs: `scripts/contracts/fragments.ts` (the header's `@see` for the seven bundles) and `docs/understand/authorization.md#where-it-lives`.
