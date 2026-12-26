---
source: src/infrastructure/http/middlewares/rate-limit.ts
source_sha256: c13b562d482f357d0ad2891a36d3487e27fea9311bc95dfa29ce40f75b872e5b
context_sha256: 695632e34736f80b0a88ed745ebb1815012d1db934c16b650d4d9f253fd37c04
generated_at: 2026-12-24T23:44:28.116378+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/middlewares/rate-limit.ts

## Purpose
Holds the shared rate-limiting machinery and the three budgets that no single module owns: the global burst brake, the api-key budget and the image-upload budget. It also exports the factory that every module's own `rate-limits.ts` budget goes through. Limiters count in a Redis-or-memory store and answer with the shared error envelope, not express-rate-limit's plain-text body.

## Key elements
- `DEFAULT_RATE_LIMIT_MAX`, `DEFAULT_UPLOAD_RATE_LIMIT_MAX`, `DEFAULT_API_KEY_RATE_LIMIT_MAX`: default ceilings for the global, upload and api-key budgets. They are read from `infrastructureRateLimitData` in `./rate-limits.generated`.
- `recordBudgetRefusal(budget, context, metadata, repeat)`: always increments `rateLimitRefusalsTotal`. If the budget is `audited`, it also records a `SECURITY_RATE_LIMIT_HIT` audit event with outcome `failure`. A `repeat` refusal writes only the audit line (`recordAuditLine`), not the stored row (`recordAudit`).
- `refuseRateLimited(budget, handChargedSeconds?)`: returns the Express handler that runs when a budget is spent. It does four things:
  - It announces the budget in the response headers.
  - It computes the wait in seconds.
  - It records the refusal.
  - It responds 429 through `refuseAntibot` with `generateRateLimited(...)`, putting the budget namespace in `details.policy`.
- `buildRateLimiter(budget)`: turns a `RateLimitBudget` into an express-rate-limit `RequestHandler`. It uses `rateLimitStore`, with escalation options when the budget has them. The window comes from `budgetWindowMs`, and `limit` comes from `budgetLimit`. The library's `standardHeaders` and `legacyHeaders` are off, and `handler` is `refuseRateLimited`. Express-rate-limit's own diagnostics go to `limiterLogger`. The limiter honours `skipSuccessfulRequests` and an optional budget `keyGenerator`. The rest of the options are cut off in the provided source.
- Internal helpers:
  - `budgetWindowMs` returns the budget's own window, or `NODE_RATE_LIMIT_WINDOW_MS` when the budget says `'shared'`.
  - `secondsUntil` returns whole seconds until reset, with a minimum of 1.
  - `infoSlotOf` returns the request property that holds the limiter's info, defaulting to `rateLimit:<namespace>`.
  - `announceBudget` appends the `RateLimit-Policy` and `RateLimit` headers.
  - `budgetLimit` reads the budget's environment variable at call time, through a per-namespace cache of readers (`limitReaders`).
  - `limiterLogger` routes the library's `warn` and `error` output to the app `logger`.

## Relationships
- `src/infrastructure/http/middlewares/rate-limit-store.ts`: supplies the Redis-or-memory store, which falls back to in-memory counting on a store error.
- `src/infrastructure/http/config.ts`: provides `rateLimitConfig` (the shared window) and `rateLimitBudgetConfig` (per-budget limits).
- `src/infrastructure/observability/audit.ts` and `src/infrastructure/observability/metrics-rate-limit.ts`: receive the audit events and the refusal counter.
- `src/infrastructure/http/request.ts`: `callerContextOf` builds the caller context for audit records.
- `src/infrastructure/http/response.ts`: `generateRateLimited` builds the 429 body, and `rateLimitItem` formats the `RateLimit` header item.
- `src/infrastructure/http/middlewares/antibot-log.ts`: `refuseAntibot` sends the 429 and logs it.
- `src/infrastructure/adapters/logger.ts`: receives the library's warnings.
- `src/infrastructure/persistence/normalize-email.ts` and `src/infrastructure/security/pseudonymise.ts`: imported, but their use is not visible in the shown portion of the file.
- `src/app/security.ts` (per the comment in `refuseRateLimited`): `installSecurity` mounts these limiters before the request logger.
- `scripts/docs/generate-rate-limit-budgets.ts` and `scripts/audit/rate-limit-keys/SKILL.md`: tooling neighbours around the budgets and keys.
- `src/app/config.ts` and `src/kernel/middlewares/authorizations.ts`: graph neighbors, but no interaction is visible in the shown portion.

## Notes
- The `RateLimit-Policy` and `RateLimit` headers are written by this file, in the IETF draft syntax. The library's `draft-8` writer is avoided because it adds `pk`, a truncated unsalted hash of the caller's key, which would identify the caller.
- Each budget stores its info under its own request property, so a limiter that skips a request leaves nothing for a later limiter to mistake for its own numbers.
- The `audited` option has three modes:
  - `true`: a stored row for every refusal.
  - `'first'`: a row for the first refusal of a key in a window, and only a line after that. The source notes this is not guaranteed. In an outage each process counts alone, and a lost Redis reply can leave a window with lines and no row.
  - `false`: no row. The global brake uses this.
- The refusal metric and the audit line are always recorded.
- Because `installSecurity` mounts these limiters before `installRequestContext` mounts the request logger, a 429 would otherwise leave no trace. `refuseAntibot` records every refusal for that reason.
- A budget that a service charges by hand has no limiter info, so the caller passes `handChargedSeconds` (default 1).
- Upload budget: `skipSuccessfulRequests` stays off, because a well-formed upload is the expensive case (image digest worker CPU).
