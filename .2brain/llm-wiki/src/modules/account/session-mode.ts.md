---
source: src/modules/account/session-mode.ts
source_sha256: a9c004e0194dda7ea02c1c1750b59e3a0cf5438b6c154e299315fc7bd543eaef
context_sha256: 560614159ab740f45931be1f3a71d5089ba090d04363bd421d67e96e565f5c00
generated_at: 2026-12-25T00:02:32.862454+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/session-mode.ts

## Purpose
Defines the two ways a deployment can keep people signed in. It is a dependency-free leaf module. The schema (a row's `mode`), the configuration (`NODE_SESSION_MODE`) and the session strategies can all refer to the modes without importing each other. The file points to `docs/understand/sessions.md#which-one-to-pick` for guidance on choosing.

## Key elements
- `SESSION_MODES`: a readonly tuple `['jwt', 'cookie']`.
  - `jwt`: a short access token plus a rotating refresh token. This is the default.
  - `cookie`: one random session id, stored hashed, in an HttpOnly cookie or a `ses_…` bearer.
- `SessionMode`: a type derived from the tuple, equal to `'jwt' | 'cookie'`.

## Relationships
The file has no imports. The neighbor list shows files related through the dependency graph, but the file content shows none of their code. The header comment names three consumers: the schema (a row's `mode`), the configuration (`NODE_SESSION_MODE`) and the strategies. These plausibly map to `src/modules/account/model.ts` and `src/modules/account/repository.ts`, `src/modules/account/session/config.ts`, and `src/modules/account/session/strategy.ts`. The other neighbors (`src/modules/account/session/family-liveness.ts`, `src/modules/account/session/listing.ts`, the test factories and the integration tests) are not described by this file.

## Notes
- Because `SessionMode` is derived from `SESSION_MODES`, adding a mode means editing only the tuple.
- The module stays a leaf on purpose. Don't add imports to it, or the cycle-avoidance it exists for is lost.
