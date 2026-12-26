---
source: src/modules/users/index.ts
source_sha256: 0b9f4f560c2c8a2217e2db98e7370c4af885adf1a31f18ca776ee89363c29212
context_sha256: 1903883c160c52e098aa434b2750d35509986c97f70f22cef71ccec6c8cac9ff
generated_at: 2026-12-25T00:33:10.942551+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/index.ts

## Purpose
Public barrel for the `users` module. It is the only surface sibling modules may import. It is wider than most barrels because `account` is the `users` end of a domain-primitives relationship: `account` authenticates and co-administers the same document this module owns.

## Key elements
- `export * from './services'` re-exports the module's services, including `userService`, the entry point siblings are meant to use.
- `export * from './events'` re-exports the module's events.
- `export type * from './model'` re-exports only types from the model. The header calls these "the schema's Zod twin".

## Relationships
- The `account` module is the sanctioned wide consumer. Its controllers (`post-login`, `post-login-2fa`, `get-oauth-callback`), `module.ts`, `emails.ts` and services (`login`, `logout`, `oauth`, `password-reset`, `password-reset-request`, `email-change`, `account-deletion`, `deletion-sign-in`, `export-job`, `caller`) are graph neighbors, so they depend on this barrel.

## Notes
- `userRepository` and the model's runtime stay inside the module even though the barrel is wide.
- `userModel` is not exported, because nothing outside the module calls it.
- Siblings should go through `userService` rather than reaching into internals.
- The header says `account`'s own steps sit behind `friends/account.ts`, which the barrel does not publish.
- The file's doc comment points to `docs/understand/strategic-ddd.md#_5-published-language-—-the-barrel` and `docs/modules/users.md#the-doors-a-sibling-module-may-use`.
