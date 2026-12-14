---
source: src/kernel/config.ts
source_sha256: 4e622076f1ad0130f8ed4af32aab77a2af0635d6535827a04321cad34f0bab42
context_sha256: 5e930417352292c985d9809b7acb43167968694fd089228fd9d5231ce7c3b29c
generated_at: 2026-12-14T08:07:41.257131+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/config.ts

## Purpose
Defines the kernel's configuration: the step-up (re-authentication) freshness windows used by `requireFreshAuth`, and the retry/retention policy for the transactional outbox relay. It lives at kernel level because any module with a money or identity route mounts `requireFreshAuth`, and modules may not reach into a sibling's config.

## Key elements
- `reauthConfig` — `defineConfig` block named `reauthentication` with two integer env-backed fields (both `min: 0`):
  - `NODE_REAUTH_TIME_CRITICAL`, default from `stepUpWindowData.critical`
  - `NODE_REAUTH_TIME_SENSITIVE`, default from `stepUpWindowData.sensitive`
- `reauthWindowSeconds(tier)` — takes a `StepUpTier` (`critical` or `sensitive`) and returns the allowed seconds since the caller last proved themselves. `critical` is for money/destructive actions, `sensitive` for identity/sessions.
- `outboxConfig` — `defineConfig` block named `outbox` with three integer fields (all `min: 1`):
  - `NODE_OUTBOX_RETENTION_DAYS`, default from `outboxRuleData.retentionDays`
  - `NODE_OUTBOX_MAX_ATTEMPTS`, default from `outboxRuleData.maxAttempts`
  - `NODE_OUTBOX_LEASE_SECONDS`, default from `outboxRuleData.leaseSeconds`

## Relationships
- Uses `defineConfig` from `src/infrastructure/config/define.ts` and the `int` field builder from `src/infrastructure/config/fields.ts`.
- Imports the `StepUpTier` type from `src/kernel/permissions.ts`.
- `src/kernel/middlewares/authorizations.ts` is the expected consumer of `reauthWindowSeconds` for `requireFreshAuth`, and `src/kernel/outbox.ts` of `outboxConfig`. Neither import is visible in this file.
- `src/app/config.ts` is a config neighbor; this file does not show how the two connect.

## Notes
- `reauthWindowSeconds` calls `reauthConfig()` on every invocation rather than caching, so a guard built at router-load time still sees live settings.
- Default values are not hard-coded here; they come from generated data modules (`stepUpWindowData`, `outboxRuleData`), so change them at the source of those modules.
