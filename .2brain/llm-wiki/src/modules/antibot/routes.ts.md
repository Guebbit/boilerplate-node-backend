---
source: src/modules/antibot/routes.ts
source_sha256: 41acc744098facf379548d66b216350bf56d6ee693a04dbce323030b4d2ec36c
context_sha256: 7b1f59624054e953d1727e7aefd469f46080ae5e2f8205f3e8a4e79d73b8a098
generated_at: 2026-12-14T11:43:52.052446+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/antibot/routes.ts

## Purpose
Route table for the antibot module. It exposes one public route: the challenge a self-hosted antibot provider issues, which is the work the client needs to render that provider's widget. What the client actually renders is determined by `antibot` on `GET /config`, not by this file.

## Key elements
- `router` (exported): an Express `Router` for antibot endpoints.
- `GET /challenge`: registered on `router` and handled by `getAntibotChallenge`. Per the inline comment, it returns 404 when the active provider issues no challenge.

## Relationships
- `src/modules/antibot/controllers/get-antibot-challenge.ts`: supplies the `getAntibotChallenge` handler bound to `GET /challenge`.
- `src/modules/antibot/module.ts`: the module definition, which is the likely consumer of the exported `router`. The mount point isn't visible here, but the route's documented path is `/antibot/challenge`.

## Notes
- The route is bounded only by the global burst brake in `src/app/security.ts`. Issuing a challenge is two random values and one HMAC, and it writes nothing.
- The expensive PBKDF2 work runs only on verify. That step sits behind the rate-limit budget of every route that mounts `humanChallengeGate`, not behind this route.
