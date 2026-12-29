---
source: src/modules/antibot/module.ts
source_sha256: 7aa244df20493dd10777dcd65b14a86b3f1b3aa8b4fff25554cb3e4c6caf45c2
context_sha256: a5036ed809f3f9bcc05c454fa4419e17ce775c3bbc592ed0566004f115a3ca4e
generated_at: 2026-12-29T06:27:21.650427+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/antibot/module.ts

## Purpose
Manifest for the `antibot` module. It publishes which human-challenge provider is active, so a frontend knows whether to render a challenge widget before submitting a guarded form. The gate that enforces the challenge (`humanChallengeGate`) is a separate cross-cutting middleware and is not part of this module.

## Key elements
- **Default export** (`satisfies AppModule`): the module's manifest entry.
  - `name: 'antibot'`.
  - `mounts`: mounts the `router` from `./routes` at `/antibot`. This is the module's one public route.
  - `publicConfig`: contributes the `antibot` key to `GET /config`, using `antibotService.config()`. The promise rejects if `NODE_ANTIBOT_PROVIDER` or `NODE_ANTIBOT_EMAIL_POLICY` names something this build doesn't have.
  - `personalData: 'none'`: the module has no persistence and collects nothing. Its challenge is stateless and is issued to callers who have no account yet.

## Relationships
- `src/kernel/registry.ts`: supplies the `AppModule` type that the manifest must satisfy.
- `src/modules/antibot/routes.ts`: supplies `router`, which is mounted under `/antibot`.
- `src/modules/antibot/service.ts`: supplies `antibotService`, whose `config()` backs `publicConfig`.

## Notes
- The manifest has no boot-time checks. `app/config.ts` validates the provider selection and its secrets, because the gate keeps running even if this module's HTTP route isn't mounted.
- `account` and `tasks` depend on `infrastructure/adapters/antibot-providers` directly, not on this module.
- The manifest declares no persistence and no locales.
- More detail is in `docs/modules/antibot.md#its-neighbourhood`.
