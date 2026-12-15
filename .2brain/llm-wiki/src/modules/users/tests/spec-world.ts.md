---
source: src/modules/users/tests/spec-world.ts
source_sha256: 0061aa67b792af1f612cb9494961d1fb7498a4e260938b71c9d03016ab755174
context_sha256: 0c7b447f775d713e99f3a4e58efd105388bcf8cde8ecdbcf0937d6336f6034c1
generated_at: 2026-12-14T12:30:36.176856+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/tests/spec-world.ts

## Purpose
Declares what the `users` module contributes to the shared "spec world" used by the sweeps. It supplies a second stored account for `{userId}`-style path segments, distinct from the owner account the sweep runs as.

## Key elements
- `specWorld` (exported const, typed `SpecWorldContribution`):
  - `key: 'userId'`: the name this contribution's seeded value is stored under.
  - `seed`: creates a user through `createUser` with email `fuzz-target@example.com` and username `fuzz-target`. It resolves to the user's `_id` as a string.
  - `parameters: ['userId']`: the path parameter names this value fills.
  - `pathPrefixes: [/^\/users\//]`: every path starting with `/users/` is tied to this contribution.

## Relationships
- Imports `createUser` from `./factories` (`src/modules/users/tests/factories.ts`) to create the account.
- Imports the `SpecWorldContribution` type from `@tests/spec-world`, which corresponds to `tests/support/spec-world.ts`. That file defines the contract this export must satisfy. Only the type is imported, so there is no runtime dependency on it from here.

## Notes
- The seeded account uses fixed credentials (`fuzz-target`), so it is intended as a stable target for fuzzing or sweep requests. It is not a general-purpose fixture.
- The module doc has a `@see` reference to the "what to clean up by hand" section of the module-removal documentation. This implies that removing the `users` module involves manual cleanup related to this file.
