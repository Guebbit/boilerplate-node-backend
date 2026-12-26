---
source: src/kernel/config.ts
source_sha256: 4e622076f1ad0130f8ed4af32aab77a2af0635d6535827a04321cad34f0bab42
context_sha256: 5e90f0d76808dabcffe1299d55f922c96118e5996f28428ef0dd7cb36a561b70
generated_at: 2026-12-24T23:48:03.849316+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/config.ts

## Purpose
Defines the kernel's configuration: the step-up (re-authentication) freshness windows that `requireFreshAuth` enforces, and the retry/retention policy for the transactional outbox relay. It lives at kernel level because any module with a money or identity route mounts `requireFreshAuth`, and modules may not reach into a sibling's config.

## Key elements
- `reauthConfig`: a `defineConfig` block named `reauthentication` with two integer env fields, both `min: 0`:
  - `NODE_REAUTH_TIME_CRITICAL`
  - `NODE_REAUTH_TIME_SENSITIVE`

  Defaults come from `stepUpWindowData` (`./step-up.generated`).
- `reauthWindowSeconds(tier)`: takes a `StepUpTier` (`critical` or `sensitive`) and returns that tier's freshness window in seconds. `critical` covers money and destructive actions. `sensitive` covers identity and sessions.
- `outboxConfig`: a `defineConfig` block named `outbox` with three integer env fields, all `min: 1`:
  - `NODE_OUTBOX_RETENTION_DAYS`
  - `NODE_OUTBOX_MAX_ATTEMPTS`
  - `NODE_OUTBOX_LEASE_SECONDS`

  Defaults come from `outboxRuleData` (`./outbox.generated`).

## Relationships
- Built on `defineConfig` (`src/infrastructure/config/define.ts`) and the `int` field helper (`src/infrastructure/config/fields.ts`).
- Imports the `StepUpTier` type from `src/kernel/permissions.ts`.
- `src/kernel/middlewares/authorizations.ts` is the likely consumer of `reauthWindowSeconds`, since it relates to `requireFreshAuth`. This is not visible in this file.
- `src/kernel/outbox.ts` is the outbox code that would use `outboxConfig`. This is also not visible here.
- `src/app/config.ts` is a graph neighbor. This file doesn't show how the two interact.
- The account, api-keys, personal-tokens and users tests, plus `tests/support/http.ts`, are neighbors in the graph. This file doesn't show how they use it.

## Notes
- `reauthWindowSeconds` calls `reauthConfig()` on every invocation instead of caching the value. A guard built at router load time therefore still sees the live setting.
- The reauth windows allow 0 (`min: 0`). The outbox values must be at least 1.
- The defaults are not literals here. They come from generated data modules (`./step-up.generated`, `./outbox.generated`), so change them at the source of those files, not in this one.
