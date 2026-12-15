---
source: tests/unit/scripts/eslint/audit-action-names.test.ts
source_sha256: 0e55b94cc3d2445a3b9237b89fa90a5c904375ee025e26e8d000ba341927da52
context_sha256: d77041d204eb8b97ac1dd8cedd06475c56150f39d49f1f3541168f88612e0ec0
generated_at: 2026-12-14T14:11:31.804680+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/eslint/audit-action-names.test.ts

## Purpose
Checks the audit-vocabulary block of the real flat ESLint config that applies to `src/modules/*/audit.ts`. That block enforces the action-name format. Because `no-restricted-syntax` replaces rather than merges across config blocks, the block must also keep the double-cast and try/catch bans. Only an actual lint run shows that all three restrictions are active, so the test runs one.

## Key elements
- `ESLINT_BIN`: path to the `eslint` binary under the repo's `node_modules`, built from `REPO_ROOT`.
- `probeDir`: module-level variable holding the current case's throwaway folder. It is unique per case (`src/modules/__audit-names-probe-<uuid>`) and removed in `afterEach`.
- `lintAuditFile(source)`: creates the probe folder and writes `audit.ts` with the given source. It spawns eslint with `--format json --no-warn-ignored` on the repo-relative path, using `execFile` with `cwd` set to `REPO_ROOT`. It resolves with the messages whose `ruleId` is `no-restricted-syntax`, and rejects if the JSON output can't be parsed. A non-zero exit is ignored, since a finding is the expected outcome.
- Test cases:
  - Accepts dotted lower snake_case names of 2 to 4 segments (`order.refunded`, `user.cart_item.removed`, `a.b.c.d`), with no messages.
  - `it.each` refuses `User.cart.removed`, `cartremoved`, `user.cart-item.removed`, `a.b.c.d.e` and `user.cart.`, with exactly one message each.
  - Still refuses a double cast (`as unknown as string`) and a try/catch, with exactly two messages.

## Relationships
- `tests/support/paths.ts`: supplies `REPO_ROOT` (imported as `@tests/paths`). It is used to locate the eslint binary, create the probe folder and set eslint's working directory.

## Notes
- The probe must be named `audit.ts` inside `src/modules/<folder>/`, because the config block matches that path by name.
- The probe folder is created inside the real source tree. If a run is killed before `afterEach`, the `__audit-names-probe-*` folder may be left behind.
- The tests use globals (`describe`, `it`, `afterEach`, `expect`) without importing them.
