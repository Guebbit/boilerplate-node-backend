---
source: scripts/contracts/authorization-bundle.ts
source_sha256: 75539c31f71d64cb6e97d8ad04c35af014390ccef7aa2cf743fb25bbbbaeb32e
context_sha256: 78313a35b7a30ccdf6f1a5a0e6d085c8bf9b643a0038ea9d88ecfb357d3415ce
generated_at: 2026-12-24T23:30:23.670111+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/authorization-bundle.ts

## Purpose
A `tsx` script that generates `shared/authorization-keys.generated.yaml`, the authorization bundle every backend reads at boot. It assembles the file from one `authorization.yaml` fragment per module plus root and kernel residual files. It is run via `npm run regenerate`. With `--check` it asserts the committed file isn't stale.

## Key elements
- `OUTPUT_FILE`: the target path, `shared/authorization-keys.generated.yaml` under `REPO_ROOT`.
- `PREFERRED_ORDER`: the section order of the original hand-written file (`products`, `cart`, `orders`, … `observability`). `core` sits between `locales` and `users`. It exists so a PHP port's diff of the file stays small.
- The top-level `writeOrCheck(...)` call: it runs on import. It passes `assembleAuthorizationKeys({...})` the following inputs:
  - `rootFile`: `shared/contracts/authorization-keys.root.yaml`, which holds everything no module owns.
  - `kernelFile`: `shared/contracts/authorization-keys.kernel.yaml`, which holds the app-level rules and sets that belong to `core`.
  - `modulesRoot`: `MODULES_ROOT`.
  - `preferred`: `PREFERRED_ORDER`.
  
  It also passes the labels `'its fragments'` and `'npm run regenerate'`.

## Relationships
- `./authorization-assembly`: provides `assembleAuthorizationKeys`, which builds the bundle content. That module also checks the fact that a module's rules live only in its own fragment.
- `./generated-file`: provides `writeOrCheck`, which writes the output file, or under `--check` compares it with the committed copy.
- `../modules-on-disk`: provides `REPO_ROOT` and `MODULES_ROOT`, used to locate the output, the shared contract files and the module fragments.

## Notes
- It is deliberately not registered in `scripts/contracts/bundle-registry.ts`. There, `shared` means the paired frontend holds a copy. This file is shared with a PHP twin in a repository this one can't access and has no pairing test for.
- `PREFERRED_ORDER` is a preference, not a registry. See `scripts/contracts/section-order.ts`.
- Fragments live in each module's `authorization.yaml`, so a module's rules disappear when the module is deleted.
- Related docs: `scripts/contracts/fragments.ts` (in place of the nonexistent `docs/build/contract-fragmentation.md`, section "the seven bundles") and `docs/understand/authorization.md#where-it-lives`.
