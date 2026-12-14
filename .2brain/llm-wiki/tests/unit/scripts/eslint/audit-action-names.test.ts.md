---
source: tests/unit/scripts/eslint/audit-action-names.test.ts
source_sha256: 0e55b94cc3d2445a3b9237b89fa90a5c904375ee025e26e8d000ba341927da52
context_sha256: d77041d204eb8b97ac1dd8cedd06475c56150f39d49f1f3541168f88612e0ec0
generated_at: 2026-12-14T09:26:07.664389+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/eslint/audit-action-names.test.ts

## Purpose
Checks the audit-vocabulary block of `eslint.config.ts` against the real flat config by running the actual `eslint` binary. `no-restricted-syntax` replaces rather than merges between config blocks. The block that adds the action-name selector must therefore also keep the double-cast and try/catch bans, and only a live lint run shows whether all three still work.

## Key elements
- `ESLINT_BIN`: path to the `eslint` executable in the repo's `node_modules`, built from `REPO_ROOT`.
- `probeDir`: module-level folder for the current case's probe module. It is reassigned on each `lintAuditFile` call and removed in `afterEach`.
- `lintAuditFile(source)`: creates `src/modules/__audit-names-probe-<uuid>/audit.ts` with the given source. It runs eslint with `--format json --no-warn-ignored` on that file. It resolves with only the `no-restricted-syntax` messages, and rejects if the JSON output can't be parsed. A non-zero exit code is ignored because findings are expected.
- Test cases:
  - Accepts dotted lower snake_case action names of 2 to 4 segments (`order.refunded`, `user.cart_item.removed`, `a.b.c.d`).
  - Refuses `User.cart.removed`, `cartremoved`, `user.cart-item.removed`, `a.b.c.d.e` and `user.cart.`, with exactly one message each.
  - Still refuses a double cast (`as unknown as string`) and a try/catch, giving two messages.

## Relationships
- `tests/support/paths.ts`: imported through the `@tests/paths` alias for `REPO_ROOT`. It is used to locate the eslint binary, create the probe folder and compute the repo-relative probe path.

## Notes
- The probe folder must sit under `src/modules/` because the config block matches `src/modules/*/audit.ts` by filename.
- Each case uses a unique UUID folder name, which is deleted afterward.
- The probe is written inside the real source tree, so an interrupted run could leave a `__audit-names-probe-*` folder behind.
- The file's header comment refers to another test, `self-barrel-import.test.ts`, as the explanation for spawning the real eslint binary.
