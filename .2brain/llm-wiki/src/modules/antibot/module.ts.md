---
source: src/modules/antibot/module.ts
source_sha256: 7aa244df20493dd10777dcd65b14a86b3f1b3aa8b4fff25554cb3e4c6caf45c2
context_sha256: 6a7ca7a2a61ebb56e06442ec1f1223d6c3bd672a3aed02905583428ef2fc341e
generated_at: 2026-12-14T11:43:22.860030+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/antibot/module.ts

## Purpose
Module manifest for the `antibot` feature. It publishes which human-challenge provider is active, so a frontend knows whether to render a widget before submitting a guarded form. The challenge gate is a separate cross-cutting middleware (`humanChallengeGate`), not part of this module.

## Key elements
- **Default export** (`satisfies AppModule`): the manifest entry registered with the kernel.
  - `name: 'antibot'`.
  - `mounts`: a single mount at `/antibot` using the `router` from `./routes`.
  - `publicConfig`: calls `antibotService.config()` and returns `{ antibot }` for `GET /config`. It rejects when `NODE_ANTIBOT_PROVIDER` or `NODE_ANTIBOT_EMAIL_POLICY` names something this build does not have.
  - `personalData: 'none'`: the module has no persistence and collects nothing. Its challenge is stateless and issued to a caller with no account yet.

## Relationships
- `src/kernel/registry.ts`: supplies the `AppModule` type that the manifest must satisfy.
- `src/modules/antibot/routes.ts`: provides the `router` mounted at `/antibot`.
- `src/modules/antibot/service.ts`: provides `antibotService`, whose `config()` backs `publicConfig`.
- `src/modules/antibot/openapi.yaml`: not imported here. It sits alongside the manifest as the module's API description.

## Notes
- The manifest has no boot-time checks. `src/app/config.ts` validates the provider selection and its secrets, because the gate keeps running even if this module's HTTP route is not mounted.
- `account` and `tasks` depend on `infrastructure/adapters/antibot-providers` directly, not on this module.
- The module declares no persistence and no locales.
