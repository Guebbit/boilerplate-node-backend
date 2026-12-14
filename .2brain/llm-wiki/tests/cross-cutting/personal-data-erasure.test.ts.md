---
source: tests/cross-cutting/personal-data-erasure.test.ts
source_sha256: 5c6237a482e78a424a85ac317a32c9a31f706fcf0ccbda28665bc222fb186c32
context_sha256: d77041d204eb8b97ac1dd8cedd06475c56150f39d49f1f3541168f88612e0ec0
generated_at: 2026-12-14T08:31:31.622884+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/personal-data-erasure.test.ts

## Purpose
A guard test that checks every module storing rows about a person declares how those rows are erased. A hard delete (GDPR Art. 17) runs each module's `personalData.erase` hook in one transaction, so a module that holds account data but declares no hook would silently leave the person's rows behind. The test pins the *declaration's presence*, not its correctness. Each module's own tests cover correctness, and the cross-module cascade is a root integration test.

## Key elements
- `EXEMPT` — map of module name to the reason it needn't carry an `erase` hook. Current entries are `users` (the cascade itself) and `audit-logs` (keeps `actorUserId`/`targetId` for the audit window as a record of what happened). The comment says to add entries only with an argument.
- `NAMES_AN_ACCOUNT` — regex matching `ref: 'User'` or a `userId` / `…UserId` key (optionally `?`) followed by `:`.
- `modulesHoldingUserRows` — computed at import time. It lists the directories under `MODULES_ROOT` whose `model.ts` exists and matches `NAMES_AN_ACCOUNT`, sorted.
- Test "finds the modules that hold rows about an account" — a non-vacuity check. The list must contain `access`, `account`, `api-keys` and `webhooks`, filtered to those where `isDeployed(name)` is true. It uses `arrayContaining` rather than `>= 1`, so a refactor that renames the ref fails the test instead of passing empty.
- `it.each` test — for each detected, non-exempt module, reads `module.ts` and expects the text to match both `/personalData:/` and `/\berase:/`.

## Relationships
- Imports `isDeployed` and `MODULES_ROOT` from the `@tests/paths` alias, which corresponds to `tests/support/paths.ts`. `MODULES_ROOT` is the directory scanned, and `isDeployed` limits the floor assertion to modules present on the current tier.

## Notes
- Source files are read as text (`readFileSync`) and never imported. This way a module that fails to load still fails the check instead of dropping out of it.
- Detection is regex-based on `model.ts`. A module with an account reference that is not written in one of the matched forms would not be detected.
- Only `module.ts` is checked, for the substrings `personalData:` and `erase:`. The test does not verify that the hook works.
- `describe`, `it` and `expect` are used as globals without an import.
