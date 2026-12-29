---
source: src/infrastructure/http/middlewares/rate-limit.ts
source_sha256: c55f0d3af9f88d66b971f25b48adaf7b405ce294d083fded3560feac3cc72cad
context_sha256: e71d9355e74820a19277b739450b6c0ca88a7f2edb7c943a81233eff38b7ce68
generated_at: 2026-12-29T05:18:48.185927+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/middlewares/rate-limit.ts

## Purpose
Holds the shared rate-limiting machinery for the HTTP layer and the three budgets that no single module owns: the global burst brake (`rateLimiter`), the api-key budget (`apiKeyLimiter`, keyed by credential), and the image-upload budget (`uploadLimiter`, shared by every module that accepts image uploads). It also exposes the factory that module-owned budgets use, so all limiters are built, counted, and refused the same way. It is backed by a Redis-or-memory store that falls back to in-memory counting on a store error. It answers through the shared error envelope rather than express-rate-limit's plain-text body.

## Key elements
- `DEFAULT_RATE_LIMIT_MAX`, `DEFAULT_UPLOAD_RATE_LIMIT_MAX`, `DEFAULT_API_KEY_RATE_LIMIT_MAX`: default ceilings, read from `infrastructureRateLimitData` (`./rate-limits.generated`). The global default applies when `NODE_RATE_LIMIT_MAX` is unset.
- `buildRateLimiter(budget)`: turns a `RateLimitBudget` into an Express `RequestHandler` via `rateLimit(...)`. Every module-owned and infrastructure-owned limiter is built here. It does the following:
  - It uses `rateLimitStore(namespace, escalation?)`.
  - It takes the window from `budgetWindowMs`.
  - It sets `handler: refuseRateLimited(budget)`.
  - It turns off the library's standard and legacy headers.
  - It passes a custom `logger`.
  - It reads the limit through `budgetLimit` and honours `skipSuccessfulRequests` and an optional `keyGenerator`.
- `refuseRateLimited(budget, handChargedSeconds?)`: returns the handler that answers a spent budget. It announces the budget headers, computes the wait, records the refusal, and responds with 429 through `refuseAntibot('rate-limit', ...)` using `generateRateLimited`. The envelope carries `details.policy` set to the namespace. A budget charged by hand passes its own wait in seconds.
- `recordBudgetRefusal(budget, context, metadata, repeat)`: always increments `rateLimitRefusalsTotal` for the budget. If the budget is `audited`, it also records `SECURITY_RATE_LIMIT_HIT` as a failure. A `repeat` refusal writes only the audit line (`recordAuditLine`), not the stored row (`recordAudit`).
- `announceBudget` (internal): appends `RateLimit-Policy` and `RateLimit` header entries per budget, in the IETF draft syntax, so stacked limiters all show. It writes these itself because the library's `draft-8` writer adds `pk`, a hash of the caller's key.
- Internal helpers:
  - `budgetWindowMs`: resolves `'shared'` to `NODE_RATE_LIMIT_WINDOW_MS`.
  - `secondsUntil`: whole seconds until the window resets, at least 1.
  - `infoSlotOf`: the per-budget request property that holds the limiter's info, defaulting to `rateLimit:<namespace>`.
  - `budgetLimit`: reads the budget's environment variable at call time, using a per-namespace cache of `rateLimitBudgetConfig` readers.
  - `limiterLogger`: routes express-rate-limit's configuration warnings and errors to the app logger.

## Relationships
- `rate-limit-store.ts`: `rateLimitStore` supplies the backing store for each limiter.
- `src/infrastructure/http/config.ts`: provides `rateLimitConfig` (the shared window) and `rateLimitBudgetConfig` (per-budget limit readers).
- `src/infrastructure/observability/audit.ts` and `metrics-rate-limit.ts`: receive audit records and the refusal counter from `recordBudgetRefusal`.
- `antibot-log.ts`: `refuseAntibot` sends the 429 and logs every refusal.
- `src/infrastructure/http/response.ts`: `generateRateLimited` builds the error body, and `rateLimitItem` builds the `RateLimit` header item.
- `src/infrastructure/http/request.ts`: `callerContextOf` supplies the caller context for audits.
- `src/infrastructure/adapters/logger.ts`: the sink for express-rate-limit's own warnings.
- `src/app.ts`: mounts the global limiter before the request logger is installed.
- `src/modules/notes/rate-limits.ts`: a module budget, built through the same factory.
- `scripts/docs/generate-rate-limit-budgets.ts`: a docs generator tied to the rate-limit budgets.
- `normalize-email.ts`, `pseudonymise.ts`, `src/app/config.ts` and `src/kernel/middlewares/authorizations.ts` are imported or related. Their use falls in the part of the file not shown here, and the visible code does not show it.

## Notes
- `audited` has three modes:
  - `true`: a stored row for every refusal.
  - `'first'`: a row for the first refusal of a key per window, and lines after that.
  - `false`: no record, as for the global brake.
- `'first'` is best-effort. During a store outage each process counts alone, so each can write a row. A lost Redis reply can skip the count, leaving a window with lines but no row. The metric and the line are always written.
- The global limiter is mounted before the request logger, so a 429 would otherwise leave no trace. This is why `refuseAntibot` logs every refusal.
- The library's headers are off on purpose. `Retry-After` is also written by `rejectResponse`, not the library.
- A budget charged by hand may never have run a limiter, so `announceBudget` finds no info and writes no headers. The refusal falls back to `handChargedSeconds` or 1.
- The upload budget deliberately does not use `skipSuccessfulRequests`, because a well-formed upload is the CPU-costly case.
- The custom `logger` option requires express-rate-limit 8.5.0 or later.
- The main docs are in `docs/understand/security.md#the-rate-limit-budgets`.
