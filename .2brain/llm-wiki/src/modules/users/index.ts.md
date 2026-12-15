---
source: src/modules/users/index.ts
generated_at: 2026-12-14T12:18:40.573124+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/index.ts

## Purpose
Public barrel for the `users` module. It is documented as the only surface a sibling module may import. It re-exports the module's services, events, and model types. The doc comment says it is wider than most barrels because `account` is the `users` end of the repo's one domain-primitives relationship, so `account` authenticates and co-administers the same document that `users` owns.

## Key elements
- `export * from './services'`: re-exports the service layer, including `userService`, which siblings are meant to go through.
- `export * from './events'`: re-exports the module's events.
- `export type * from './model'`: type-only re-export of the model, described as "the schema's Zod twin". No runtime values from the model are exported.

## Relationships
- The graph neighbors are all under `src/modules/account/` (controllers, `emails.ts`, `module.ts`, and services such as login, logout, oauth, password reset, email change, account deletion, and export job). They sit on the consuming side of this barrel, which matches the comment that `account` is the sibling with wider access.
- The file content doesn't show which symbol each neighbor imports.

## Notes
- Deliberately not exported:
  - `userRepository`.
  - The model's runtime.
  - `userModel`, which nothing outside the module calls.
- Per the doc comment, `account`'s own steps sit behind `friends/account.ts`, which the barrel does not publish.
- Siblings should use `userService` and not reach into the repository or model.
- Further context is in `docs/understand/strategic-ddd.md#_5-published-language-—-the-barrel` and `docs/modules/users.md#the-doors-a-sibling-module-may-use`.
