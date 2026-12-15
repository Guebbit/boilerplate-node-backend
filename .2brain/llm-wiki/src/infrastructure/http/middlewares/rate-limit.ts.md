---
source: src/infrastructure/http/middlewares/rate-limit.ts
source_sha256: f2499c5a3bb6b69e8d2897505935942b186ae10e6e970f553fa9be7d40b4bc44
context_sha256: 695632e34736f80b0a88ed745ebb1815012d1db934c16b650d4d9f253fd37c04
generated_at: 2026-12-14T10:43:38.622654+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/middlewares/rate-limit.ts

## Purpose
Holds the shared rate-limiting machinery for the HTTP layer, plus the three budgets that no feature module owns: the global burst brake (`rateLimiter`), the api-key budget (`apiKeyLimiter`, keyed by credential), and the image-upload budget (`uploadLimiter`, shared by every module whose routes accept an image upload). It also provides the factory every module's own `rate-limits.ts` budget is built with, so all limiters behave the same way and answer through the shared error envelope.

## Key elements
- `DEFAULT_RATE_LIMIT_MAX`, `DEFAULT_UPLOAD_RATE_LIMIT_MAX`, `DEFAULT_API_KEY_RATE_LIMIT_MAX`: default ceilings, read from `infrastructureRateLimitData` (`./rate-limits.generated`). The global default applies when `NODE_RATE_LIMIT_MAX` is unset.
- `buildRateLimiter(budget)`: turns a `RateLimitBudget` into an Express `RequestHandler` using `express-rate-limit`. It sets:
  - the store, from `rateLimitStore(namespace, escalation?)`;
  - the window and limit;
  - `skipSuccessfulRequests`;
  - an optional `keyGenerator`;
  - a custom `handler`;
  - the library's own headers turned off (`standardHeaders` and `legacyHeaders` are `false`);
  - a custom `logger`.
- `refuseRateLimited(budget, handChargedSeconds?)`: builds the 429 handler. It appends the budget's headers, computes the wait, records the refusal, and responds through `refuseAntibot` with `generateRateLimited(...)`. The error details carry `policy: <namespace>`.
- `recordBudgetRefusal(budget, context, metadata, repeat)`: always increments `rateLimitRefusalsTotal`. If the budget is `audited`, it also records an audit event (`SECURITY_RATE_LIMIT_HIT`, outcome `failure`). A `repeat` refusal writes only the audit line (`recordAuditLine`), not a stored row (`recordAudit`).
- Internal helpers:
  - `budgetWindowMs`: resolves `'shared'` to `NODE_RATE_LIMIT_WINDOW_MS`.
  - `secondsUntil`: whole seconds until reset, at least 1.
  - `infoSlotOf`: the request property where the limiter stores its `RateLimitInfo`, defaulting to `rateLimit:<namespace>`.
  - `announceBudget`: writes the `RateLimit-Policy` and `RateLimit` headers.
  - `budgetLimit`: reads the limit from a cached per-namespace config reader, at call time.
  - `limiterLogger`: routes the library's configuration warnings to the app logger.

## Relationships
- **`src/infrastructure/http/middlewares/rate-limit-store.ts`**: supplies the Redis-or-memory store, including the optional escalation settings. The header says it falls back to in-memory counting on a store error.
- **`src/infrastructure/http/config.ts`**: provides `rateLimitConfig()` (shared window) and `rateLimitBudgetConfig()` (per-budget limit from an environment variable).
- **`src/infrastructure/http/middlewares/antibot-log.ts`**: `refuseAntibot` sends the 429 response and logs every refusal.
- **`src/infrastructure/http/response.ts`**: `generateRateLimited` builds the error envelope. `rateLimitItem` formats the `RateLimit` header item.
- **`src/infrastructure/http/request.ts`**: `callerContextOf` gives the caller context for auditing.
- **`src/infrastructure/observability/audit.ts`** and **`src/infrastructure/observability/metrics-rate-limit.ts`**: receive the audit records and the refusal counter.
- **`src/infrastructure/adapters/logger.ts`**: receives the express-rate-limit warnings and errors.
- **`src/infrastructure/persistence/normalize-email.ts`** and **`src/infrastructure/security/pseudonymise.ts`**: imported here (likely for building keys for the budgets in this file), but their use is not visible in the shown portion.
- **`src/app/security.ts`**: the comments say `installSecurity` mounts these limiters before `installRequestContext` mounts the request logger.
- **`scripts/docs/generate-rate-limit-budgets.ts`**, **`scripts/audit/rate-limit-keys/SKILL.md`**, **`src/app/config.ts`**, and **`src/kernel/middlewares/authorizations.ts`**: listed as graph neighbors. Their interactions are not visible in the shown portion.

## Notes
- `express-rate-limit`'s built-in headers are disabled on purpose. Its `draft-8` writer always adds `pk`, a truncated unsalted hash of the caller's key (an IPv4 address for the global budget). Headers are written by `announceBudget` instead, one named item per budget, so stacked limiters all appear.
- `Retry-After` is written by `rejectResponse` (per the comment), not by the library.
- The `audited` option has three modes:
  - `true`: a stored row for every refusal.
  - `'first'`: a row for the first refusal of a key per window, and a line for the rest. This is not guaranteed. During an outage each process counts alone, and a lost Redis reply can skip the first count.
  - `false`: no row. The global brake uses this to avoid noise from port scans.
- Limiters are mounted before the request logger, so a 429 would otherwise leave no trace. `refuseAntibot` is what records every refusal.
- Upload limiting keeps `skipSuccessfulRequests` off, because a well-formed upload (CPU cost in the `worker.image.digest` pipeline) is the expensive case.
- A budget charged by hand by a service may have no window or limiter info. In that case the caller passes the wait in seconds.
- Limits are read at call time, but the config reader is cached per namespace.
