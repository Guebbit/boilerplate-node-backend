---
source: tests/cross-cutting/personal-data-erasure.test.ts
source_sha256: 409c200f7e9b06e6f994739f00964c2cfdb0720416e50bbff9cc41c1ce249d59
context_sha256: d77041d204eb8b97ac1dd8cedd06475c56150f39d49f1f3541168f88612e0ec0
generated_at: 2026-12-25T00:44:51.095992+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/personal-data-erasure.test.ts

## Purpose
A guard test for GDPR Art. 17 hard deletion. Any module whose `model.ts` holds rows about an account must declare a `personalData.erase` hook in its manifest (`module.ts`). Otherwise the hard-delete cascade, which runs every module's hook in one transaction, would silently leave that person's rows behind. The test checks that the declaration is present. It does not check that the hook works. Each module's own tests cover that, and the cross-module cascade is covered by a root integration test.

## Key elements
- `EXEMPT`: a record of module names allowed to have no `erase` hook, each with a stated reason. Currently `users` (it is the cascade itself) and `audit-logs` (it keeps the trail for the audit window). The comment says to add entries only with an argument.
- `NAMES_AN_ACCOUNT`: a regex matching `ref: 'User'`, or a `userId` / `…UserId` key (optionally `?`) followed by `:`.
- `modulesHoldingUserRows`: a sorted list of module folders under `MODULES_ROOT` whose `model.ts` exists and matches the regex. It is built at import time, with `readdirSync` and `readFileSync`.
- Test "finds the modules that hold rows about an account": a non-vacuity check. The list must contain at least `access`, `account`, `api-keys`, `personal-tokens` and `webhooks`, filtered to those where `isDeployed(name)` is true. It uses `arrayContaining`, so extra modules are allowed.
- Parameterized test `%s declares an erase hook in its manifest`: runs for every detected module not in `EXEMPT`. It reads `module.ts` and asserts it matches `/personalData:/` and `/\berase:/`.

## Relationships
- Imports `isDeployed` and `MODULES_ROOT` from `@tests/paths` (`tests/support/paths.ts`). `MODULES_ROOT` is the directory scanned, and `isDeployed` limits the expected-modules floor to modules present on the current tier.

## Notes
- Source files are read as text and the modules are never loaded. A module that fails to load therefore fails the check instead of vanishing from it.
- The check is textual, so it only confirms the strings `personalData:` and `erase:` appear in the manifest. It does not confirm they are structured correctly.
- The non-vacuity floor exists so that renaming the `ref` convention fails the test instead of leaving it passing on an empty list. The comment notes that `access`, `api-keys`, `personal-tokens` and `webhooks` use plain id strings, which the old `ref: 'User'` match missed.
- Only `model.ts` is scanned. Account references declared elsewhere are not detected.
- A detected non-exempt module with no `module.ts` would throw on `readFileSync`.
