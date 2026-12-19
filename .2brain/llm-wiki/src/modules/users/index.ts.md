---
source: src/modules/users/index.ts
generated_at: 2026-12-19T06:23:32.230622+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/index.ts

## Purpose
Public barrel for the `users` module and the only surface a sibling module may import. It re-exports the module's services, events, and model types. The module doc comment says the barrel is wider than most because `account` is the `users` end of the repo's one domain-primitives relationship: it authenticates and co-administers the same document `users` owns.

## Key elements
- `export * from './services'`: the service layer, including `userService`, which is how siblings reach user behavior.
- `export * from './events'`: the module's events.
- `export type * from './model'`: type-only re-export of the model, described as the schema's Zod twin. No runtime values come through it.

## Relationships
- The neighbors are all under `src/modules/account/`: controllers (`get-oauth-callback`, `post-login`, `post-login-2fa`), `emails.ts`, `module.ts`, and services (`account-deletion`, `caller`, `deletion-sign-in`, `email-change`, `export-job`, `login`, `logout`, `oauth`, `password-reset-request`, `password-reset`). They sit on the consuming side of this barrel. The doc comment names `account` as the sibling this wider surface exists for.

## Notes
- `userRepository` and the model's runtime stay inside the module even though the barrel is wider than usual. Siblings must go through `userService`.
- `userModel` is deliberately not exported, because nothing outside the module calls it.
- The doc comment says `account`'s own steps sit behind `friends/account.ts`, which this barrel does not publish.
- The doc comment points to `docs/understand/strategic-ddd.md#_5-published-language-—-the-barrel` and `docs/modules/users.md#the-doors-a-sibling-module-may-use` for the rationale and the list of allowed doors.
