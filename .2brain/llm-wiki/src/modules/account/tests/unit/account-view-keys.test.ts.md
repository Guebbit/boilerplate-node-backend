---
source: src/modules/account/tests/unit/account-view-keys.test.ts
source_sha256: d4c1fadf5448a469e8f0b4da699897ab4eff52b336da3f545df437f21be7f59e
context_sha256: 748ad7c135ec643153673926409e6e350e91fc009b40810b0ded126d7abda1a3
generated_at: 2026-12-14T11:38:19.086793+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/unit/account-view-keys.test.ts

## Purpose
A type-level guard test for the `accountView` hook on `AppModule`. It checks that a module's `accountView` may add its own members to the account answer but may not set a member the base `account` answer fills itself. The type does the enforcing, so `tsc` verifies this file more strictly than jest does.

## Key elements
- `addsOwnMember`: an `AppModule['accountView']` that resolves `{}`. It compiles, which shows that adding no base member is allowed.
- `setsBaseMember`: an `AppModule['accountView']` that resolves an object with `abilities` (`secondFactorRequired`, `grantableRoles`, `tenant`, `platform`, `version`). It is marked `@ts-expect-error`, so it must fail to compile.
- `describe('AppModule.accountView')`: has one jest test that only asserts the two values form an array of length 2. The test is a runtime placeholder, and the real check happens at compile time.

## Relationships
- `src/kernel/registry.ts`: provides the `AppModule` type, imported with `import type`. The test indexes into `AppModule['accountView']`.
- `src/modules/account/session/account-view.ts`: imported for its side effects only (`import '../../session/account-view'`). The file does not use any of its exports. The import likely brings in the declaration that gives `AppModule` its `accountView` member and the base answer type. The file content doesn't confirm this.

## Notes
- If a base key such as `abilities` becomes settable, the `@ts-expect-error` becomes an unused directive. `tsc` then reports an error, and this is how the test fails.
- Passing jest alone does not show the guard works. Type checking must also cover this file.
