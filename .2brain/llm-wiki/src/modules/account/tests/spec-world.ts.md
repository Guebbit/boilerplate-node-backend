---
source: src/modules/account/tests/spec-world.ts
source_sha256: 513eba02bee4c6b14631d7b4dfeaf0832399f9b6b499e63e41342c4b868a7a36
context_sha256: 5424462ee66df26e32277491e910e2320af8df8fdb63f084a5e56f8ba4750e4c
generated_at: 2026-12-14T11:38:13.677175+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/spec-world.ts

## Purpose
Declares what the `account` module contributes to the shared "spec world" used by the sweeps. It supplies a live session belonging to the account the sweep runs as. That session fills the `{sessionId}` path parameter and any `/account/sessions` path. The module doc links to `docs/understand/modules-template.md#what-to-clean-up-by-hand`, so this contribution is one of the things to clean up by hand when the module is removed.

## Key elements
- `specWorld` (exported, typed `SpecWorldContribution`) has these fields:
  - `key: 'sessionId'` is the name the seeded value is stored under.
  - `seed(owner)` plants a session for `owner.id` with a fresh `randomUUID()`. It uses `plantSession` and passes `mode: getSessionMode()`. It resolves to `String(row.familyId)`.
  - `parameters: ['sessionId']` lists the path parameters this value fills.
  - `pathPrefixes: [/^\/account\/sessions\//]` lists the paths that this contribution applies to.
  - `personalData: 'sessions'` is a tag that appears to mark the kind of personal data involved. The file doesn't explain how it is consumed.

## Relationships
- `tests/support/spec-world.ts` defines the `SpecWorldContribution` type that this file implements. It is imported through the `@tests/spec-world` alias.
- `./factories` provides `plantSession`, which inserts the session row.
- `../session/config` provides `getSessionMode`, so the planted session matches the mode the suite is running in.

## Notes
- The planted session is a second one, separate from the session the sweep signs in with. Revoking it therefore doesn't sign the caller out.
- The session mode must match the suite's mode. According to the file's comment, the session list and revocation only look at rows in that mode.
- The seeded value is the session's `familyId`, not a row id.
