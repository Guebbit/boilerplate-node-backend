---
source: src/modules/antibot/index.ts
source_sha256: 0facc8744803abb9d7dcca634642fd1b44fbe27a93a4d5acb389015bed7180cd
context_sha256: 2a8ed16d8c93df1758937be7fd4d845aa7c24a29293cd65c309111f43ed6708f
generated_at: 2026-12-14T11:43:13.927494+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/antibot/index.ts

## Purpose
Public barrel for the `antibot` module. It is the only surface a sibling module may import. It publishes the service that `GET /config` composes and nothing else.

## Key elements
- `export * from './service'` re-exports everything the service module exports. It is the file's only statement.

## Relationships
- `src/modules/antibot/service.ts`: the only file re-exported. Whatever `service.ts` exports becomes the module's public API.

## Notes
- The module's wiring (`module.ts`, `routes.ts`, `controllers/`) is deliberately not published by this barrel.
- The humanity gate is a cross-cutting middleware (`humanChallengeGate`), not part of this barrel. `account` and `tasks` import `infrastructure/http/middlewares/human-challenge` and `infrastructure/adapters/antibot` directly, not this module.
- Adding a new export for other modules means exporting it from `service.ts` or adding another re-export here. Wiring files should stay out of the barrel.
- The file's doc comment points to `docs/modules/antibot.md#its-neighbourhood` and `docs/understand/strategic-ddd.md#_5-published-language-—-the-barrel`.
