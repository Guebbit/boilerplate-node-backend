---
source: src/infrastructure/http/middlewares/rate-limit.ts
source_sha256: f2499c5a3bb6b69e8d2897505935942b186ae10e6e970f553fa9be7d40b4bc44
context_sha256: f7fb717b6706e247670625de7ae41a9bb19c84b638f18652d45ee7f5f1544eb2
generated_at: 2026-12-19T06:13:34.546208+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/middlewares/rate-limit.ts

## Purpose
Holds the shared rate-limiting machinery and the three budgets that no single module owns: the global burst brake, the api-key budget (keyed by credential) and the image-upload budget (shared by every module whose routes accept uploads). It also exports `buildRateLimiter`, the factory that every module's own `rate-limits.ts` budget goes through. Refusals are answered through the shared error envelope instead of express-rate-limit's plain-text body.

## Key elements
- `DEFAULT_RATE_LIMIT_MAX`, `DEFAULT_UPLOAD_RATE_LIMIT_MAX`, `DEFAULT_API_KEY_RATE_LIMIT_MAX`: default ceilings, read from `infrastructureRateLimitData` (`./rate-limits.generated`). The global default applies when `NODE_RATE_LIMIT_MAX` is unset.
- `recordBudgetRefusal(budget, context, metadata, repeat)`: increments `rateLimitRefusalsTotal` for the budget's namespace. If the budget is `audited`, it also records a `SECURITY_RATE_LIMIT_HIT` audit event. A `repeat` refusal writes only an audit line (`recordAuditLine`), not a stored row (`recordAudit`).
- `refuseRateLimited(budget, handChargedSeconds?)`: returns the Express handler that answers a spent budget.
  - It writes the `RateLimit-Policy` and `RateLimit` headers.
  - It computes the wait, either from the limiter's info or from the seconds a hand-charged caller passes.
  - It records the refusal.
  - It responds 429 via `refuseAntibot('rate-limit', …)` with `generateRateLimited(...)`. The error details carry `policy: <namespace>`.
- `buildRateLimiter(budget)`: turns a `RateLimitBudget` into an express-rate-limit middleware. It uses `rateLimitStore(namespace, escalation)` as the store and `budgetWindowMs` for the window. The library's own headers are off, `refuseRateLimited` is the handler, `limiterLogger` is the library's logger, the limit comes from `budgetLimit`, and `skipSuccessfulRequests` defaults to false. A budget's `keyGenerator` is passed through when it has one.
- Internal helpers:
  - `budgetWindowMs` resolves a `'shared'` window to `NODE_RATE_LIMIT_WINDOW_MS`.
  - `secondsUntil` rounds the reset time up to whole seconds, with a minimum of 1.
  - `infoSlotOf` names the request property that holds a budget's `RateLimitInfo`. It defaults to `rateLimit:<namespace>`.
  - `announceBudget` appends the IETF-draft-style header entries.
  - `budgetLimit` reads the budget's environment variable through a per-namespace cache of `rateLimitBudgetConfig` readers (`limitReaders`).
- The module header names `rateLimiter`, `apiKeyLimiter` and `uploadLimiter` as this file's exports. Their definitions are beyond the part of the file shown here.

## Relationships
- `src/infrastructure/http/middlewares/rate-limit-store.ts`: supplies the Redis-or-memory store. Per the file header, it falls back to counting in memory on a store error.
- `src/infrastructure/http/middlewares/antibot-log.ts`: `refuseAntibot` sends the 429 response and records every refusal, including the global brake's.
- `src/infrastructure/http/config.ts`: provides `rateLimitConfig()` (shared window) and `rateLimitBudgetConfig()` (per-budget limit).
- `src/infrastructure/http/request.ts`: `callerContextOf` supplies the caller context for auditing.
- `src/infrastructure/http/response.ts`: `generateRateLimited` builds the error envelope and `rateLimitItem` formats the `RateLimit` header item.
- `src/infrastructure/observability/audit.ts` and `src/infrastructure/observability/metrics-rate-limit.ts`: receive the audit events and the refusal counter.
- `src/infrastructure/adapters/logger.ts`: the sink for express-rate-limit's configuration warnings.
- `src/infrastructure/persistence/normalize-email.ts` and `src/infrastructure/security/pseudonymise.ts`: imported here. The visible part of the file doesn't show how they are used.
- `src/app/security.ts`: mounts these limiters (`installSecurity`), ahead of the request logger.
- `scripts/docs/generate-rate-limit-budgets.ts` and `src/modules/account/mail-budget.ts`: graph neighbors. The visible part of the file doesn't show how it interacts with either.

## Notes
- The limiters run before `installRequestContext` mounts the request logger. A 429 would otherwise leave no trace, so `refuseAntibot` records every refusal.
- `RateLimit` and `RateLimit-Policy` are written by this file on purpose. express-rate-limit's `draft-8` writer adds a `pk` value, a truncated unsalted hash of the caller's key, and `pk` identifies the caller.
- `audited` has three modes:
  - `true`: a stored row for every refusal.
  - `'first'`: a row for the first refusal of a key per window, and lines after that. This is not guaranteed. In an outage each process counts alone, and a lost Redis reply can skip the number, so a window may have lines and no row.
  - `false`: no row, which is the global brake's setting. The metric and the line are always there.
- Upload limits are deliberately not set to `skipSuccessfulRequests`. A well-formed upload is the CPU-expensive case, not a rejected one.
- The comments say express-rate-limit's `logger` option shipped in version 8.5.0. It reports an `X-Forwarded-For` header arriving while `trust proxy` is off, which makes every caller share one bucket.
