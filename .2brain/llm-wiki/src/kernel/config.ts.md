---
source: src/kernel/config.ts
source_sha256: 4e622076f1ad0130f8ed4af32aab77a2af0635d6535827a04321cad34f0bab42
context_sha256: ff00f6ee3e7b8e13ee17f644c3e6abb35517ceabe83eab1d4f1da5f4cb201082
generated_at: 2026-12-14T11:03:09.878313+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/config.ts

## Purpose
Defines the kernel-level configuration for step-up (re-authentication) windows and the outbox relay's retry policy. It lives in the kernel rather than a sign-in module because any module with a money or identity route mounts `requireFreshAuth`, and modules may not reach into a sibling's config.

## Key elements
- `reauthConfig`: a `defineConfig` named `reauthentication` with two integer fields (both `min: 0`):
  - `NODE_REAUTH_TIME_CRITICAL`
  - `NODE_REAUTH_TIME_SENSITIVE`

  Defaults come from `stepUpWindowData` (`./step-up.generated`).
- `reauthWindowSeconds(tier)`: returns the freshness window in seconds for a `StepUpTier`. `'critical'` maps to `NODE_REAUTH_TIME_CRITICAL`, and any other tier maps to `NODE_REAUTH_TIME_SENSITIVE`. Critical covers money and destructive actions. Sensitive covers identity and sessions.
- `outboxConfig`: a `defineConfig` named `outbox` with three integer fields (all `min: 1`):
  - `NODE_OUTBOX_RETENTION_DAYS`
  - `NODE_OUTBOX_MAX_ATTEMPTS`
  - `NODE_OUTBOX_LEASE_SECONDS`

  Defaults come from `outboxRuleData` (`./outbox.generated`).

## Relationships
- Uses `defineConfig` from `src/infrastructure/config/define.ts` and the `int` field builder from `src/infrastructure/config/fields.ts`.
- Imports the `StepUpTier` type from `src/kernel/permissions.ts`.
- Its neighbors `src/kernel/middlewares/authorizations.ts` and `src/kernel/outbox.ts` are the likely consumers, given the file's stated purpose. `src/app/config.ts` is also a neighbor. The file content doesn't show how any of these use it.
- The contract and integration tests under `src/modules/*/tests/` and `tests/support/http.ts` are also graph neighbors. The file content doesn't show how they use it.

## Notes
- `reauthWindowSeconds` calls `reauthConfig()` on every invocation. A guard built when a router loads therefore still sees the live setting.
- Defaults are not literals in this file. They come from generated data modules (`./step-up.generated` and `./outbox.generated`), so change the source data rather than editing the values here.
- Env-style names (`NODE_*`) are the config keys. The file doesn't show how they are resolved.
- Per `@see`, ownership rules are documented at `docs/operate/configuration.md#who-owns-what`.
