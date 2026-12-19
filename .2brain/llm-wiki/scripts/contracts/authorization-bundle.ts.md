---
source: scripts/contracts/authorization-bundle.ts
generated_at: 2026-12-19T04:27:17.552493+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/authorization-bundle.ts

## Purpose
A `tsx` script (run via `npm run regenerate`) that builds `shared/authorization-keys.generated.yaml`, the committed authorization-keys bundle every backend reads at boot. It assembles the file from per-module `authorization.yaml` fragments plus root and kernel residual files. With `--check`, it verifies the committed file isn't stale instead of writing it.

## Key elements
- `OUTPUT_FILE`: `shared/authorization-keys.generated.yaml` under `REPO_ROOT`.
- `PREFERRED_ORDER`: the preferred section order (`products`, `cart`, `orders`, … `api-keys`, `observability`). It matches the original hand-written file, so a PHP port's diff stays small. `core` sits between `locales` and `users`.
- A top-level `writeOrCheck(...)` call, which runs on import and does the work. It passes the output path, the assembled content, the label `'its fragments'`, and the regenerate command `'npm run regenerate'`.
- `assembleAuthorizationKeys({...})` is called with:
  - `rootFile`: `shared/contracts/authorization-keys.root.yaml`, which holds everything no module owns.
  - `kernelFile`: `shared/contracts/authorization-keys.kernel.yaml`, which holds app-level rules and sets belonging to `core` (see `src/kernel/translation.ts`'s translation port).
  - `modulesRoot`: `MODULES_ROOT`.
  - `preferred`: `PREFERRED_ORDER`.

## Relationships
- `./authorization-assembly`: provides `assembleAuthorizationKeys`, which reads the fragments. The header says the check that a module's rules and sets match its fragments lives there.
- `./generated-file`: provides `writeOrCheck`, which writes the file, or compares it under `--check`.
- `../modules-on-disk`: provides `REPO_ROOT` and `MODULES_ROOT`, used to locate the output, the root and kernel files, and the module fragments.

## Notes
- Each rule, set and module-declared verb lives in its module's `authorization.yaml`, so a module's rules disappear when the module is deleted. The bundle reads only fragments that exist.
- This bundle is deliberately not in `scripts/contracts/bundle-registry.ts`. There, `shared` means the paired frontend holds a copy. This file is shared with a PHP twin in a repository this one can't access, and no pairing test covers it.
- `PREFERRED_ORDER` is a preference, not a registry. See `scripts/contracts/section-order.ts`.
- Docs: `scripts/contracts/fragments.ts` (in place of the header's `contract-fragmentation.md` reference, `#the-seven-bundles`) and `docs/understand/authorization.md#where-it-lives`.
