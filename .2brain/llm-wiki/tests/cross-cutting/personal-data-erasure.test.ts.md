---
source: tests/cross-cutting/personal-data-erasure.test.ts
source_sha256: 5c6237a482e78a424a85ac317a32c9a31f706fcf0ccbda28665bc222fb186c32
context_sha256: d77041d204eb8b97ac1dd8cedd06475c56150f39d49f1f3541168f88612e0ec0
generated_at: 2026-12-14T12:59:16.040938+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/personal-data-erasure.test.ts

## Purpose
A guard test that checks every module storing rows about an account declares how its personal data is erased. A hard delete (GDPR Art. 17) runs each module's `personalData.erase` hook in one transaction. A module that holds user-linked data but has no hook would leave that person's rows behind without any error. The test checks that the declaration exists. It does not check that the hook is correct. Each module's own tests cover correctness.

## Key elements
- `EXEMPT`: a record of module names that don't need an `erase` hook, each with a reason.
  - `users`: it is the cascade itself.
  - `audit-logs`: it keeps `actorUserId` and `targetId` for the audit window, as a record of what happened.
  - The comment says to add entries only with an argument.
- `NAMES_AN_ACCOUNT`: a regex that matches `ref: 'User'` or a `userId` / `…UserId` key (optionally `?`) followed by `:`.
- `modulesHoldingUserRows`: computed at import time. It lists the subdirectories of `MODULES_ROOT` whose `model.ts` exists and matches `NAMES_AN_ACCOUNT`, sorted.
- Test "finds the modules that hold rows about an account": a non-vacuity check. The list must contain `access`, `account`, `api-keys` and `webhooks`, filtered to those where `isDeployed(name)` is true. The comment says it is a floor, not `>= 1`, so a refactor that renames the ref fails the test.
- Parameterized test `%s declares an erase hook in its manifest`: runs for each detected module not in `EXEMPT`. It reads `module.ts` and expects the text to match `/personalData:/` and `/\berase:/`.

## Relationships
- `tests/support/paths.ts`, imported as `@tests/paths`, provides `MODULES_ROOT` (the directory scanned) and `isDeployed(name)` (limits the expected-module floor to modules that are deployed).

## Notes
- Files are read as text and not loaded. A module that fails to load therefore fails the check instead of dropping out of it.
- Only `model.ts` is scanned for detection and only `module.ts` for the declaration. The checks are regex matches on source text, so they can't tell whether `personalData:` and `erase:` are in the right place.
- Detection also covers plain id-string fields such as `userId`, not only `ref: 'User'`. This is how `access`, `api-keys` and `webhooks` are caught.
- The cross-module cascade is not tested here. The header comment says it belongs in a root integration test on tiers that have one.
