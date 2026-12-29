---
source: src/modules/antibot/routes.ts
source_sha256: 1e072012312cf2448a5fcd8297b7ea80a3c7a21d117ae1f07c575976e535d040
context_sha256: 7b1f59624054e953d1727e7aefd469f46080ae5e2f8205f3e8a4e79d73b8a098
generated_at: 2026-12-29T06:27:36.461682+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/antibot/routes.ts

## Purpose
Route table for the antibot module. It exposes one public route: the challenge a self-hosted antibot provider issues, which supplies the work needed to render that provider's widget. What the client actually renders is determined by `antibot` on `GET /config`, not by this file.

## Key elements
- `router`: an Express `Router` that carries the antibot endpoints.
- `GET /challenge` (mounted as `/antibot/challenge`): handled by `getAntibotChallenge`. It returns 404 when the active provider issues no challenge.

## Relationships
- `src/modules/antibot/controllers/get-antibot-challenge.ts`: provides the `getAntibotChallenge` handler bound to `GET /challenge`.
- `src/modules/antibot/module.ts`: a graph neighbor of this file. The file itself doesn't show how the two connect, but `router` is the export a module definition would use.

## Notes
- The only rate limiting on this route is the global burst brake in `src/app.ts`. Issuing a challenge is cheap: two random values and one HMAC, with no writes.
- The expensive PBKDF2 work happens at verify time. It sits behind the rate-limit budget of every route that mounts `humanChallengeGate`, not behind this route.
