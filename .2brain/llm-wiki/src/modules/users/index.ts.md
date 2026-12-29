---
source: src/modules/users/index.ts
source_sha256: 0b9f4f560c2c8a2217e2db98e7370c4af885adf1a31f18ca776ee89363c29212
context_sha256: 8f71587a956ff068facbee3dde9279ef70dee821761585526de987c972b39441
generated_at: 2026-12-29T06:35:14.387232+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/index.ts

## Purpose
Public barrel for the `users` module and the only surface a sibling module may import. It re-exports the module's services, events, and model types, and keeps the repository and the model's runtime internal.

## Key elements
- `export * from './services'`: publishes the service layer, including `userService`, which siblings use to reach user data.
- `export * from './events'`: publishes the module's events.
- `export type * from './model'`: re-exports only the types of the schema's Zod twin. No model runtime is exposed.

## Relationships
- The neighbors listed are all in `src/modules/account/`: controllers, services, `emails.ts`, and `module.ts`. According to the file's doc comment, `account` is the `users` end of the one domain-primitives relationship in the repo. It authenticates and co-administers the same document `users` owns. That is why this barrel is wider than most.
- `account`'s own steps sit behind `friends/account.ts`, which this barrel does not publish.
- Those neighbors are presumably the consumers of this barrel. The file shows no import statements, so which neighbor uses which export isn't visible here.

## Notes
- `userRepository` and the model's runtime are deliberately not exported. Siblings must go through `userService`.
- `userModel` is not exported because nothing outside the module calls it.
- The doc comment points to `docs/understand/strategic-ddd.md#_5-published-language-—-the-barrel` and `docs/modules/users.md#the-doors-a-sibling-module-may-use` for the rationale and the list of allowed entry points.
