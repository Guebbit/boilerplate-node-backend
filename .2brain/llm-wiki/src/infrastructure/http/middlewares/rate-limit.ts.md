---
source: src/infrastructure/http/middlewares/rate-limit.ts
source_sha256: f2499c5a3bb6b69e8d2897505935942b186ae10e6e970f553fa9be7d40b4bc44
context_sha256: ac5f77c6171c9523b9e4b1db3a36cb834786bb987dd1587d12b2bb428079975c
generated_at: 2026-12-14T07:52:49.212064+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/middlewares/rate-limit.ts

## Purpose
Holds the shared rate-limiting machinery for the HTTP layer, plus the three budgets no single module owns: the global burst brake, the api-key budget, and the image-upload budget. Every module's own `rate-limits.ts` budget is built through the same factory, `buildRateLimiter`, so refusals, headers, auditing and metrics behave uniformly.

## Key elements
- `rateLimiter`, `apiKeyLimiter`, `uploadLimiter`: the three limiters this file owns (global brake, credential-keyed api-key budget, and the image-upload budget shared by every module with image-upload routes). Their definitions fall in the part of the file not shown here.
- `DEFAULT_RATE_LIMIT_MAX`, `DEFAULT_UPLOAD_RATE_LIMIT_MAX`, `DEFAULT_API_KEY_RATE_LIMIT_MAX`: default ceilings, read from `infrastructureRateLimitData` (`./rate-limits.generated`). The global default applies when `NODE_RATE_LIMIT_MAX` is unset.
- `buildRateLimiter(budget)`: turns a `RateLimitBudget` into an Express `RequestHandler` via `express-rate-limit`. It configures:
  - a store from `rateLimitStore(namespace, escalation?)`;
  - the window from `budgetWindowMs`;
  - the limit from `budgetLimit`;
  - `skipSuccessfulRequests`, plus an optional `keyGenerator`;
  - the library's own headers turned off, with `refuseRateLimited` as the handler and `limiterLogger` as its logger.
- `refuseRateLimited(budget, handChargedSeconds?)`: builds the 429 handler. It:
  - announces the budget's headers;
  - computes the wait;
  - records the refusal;
  - answers through `refuseAntibot` using the shared `generateRateLimited` error envelope, with `details.policy` set to the budget namespace.
- `recordBudgetRefusal(budget, context, metadata, repeat)`: increments `rateLimitRefusalsTotal` for every refusal. If the budget is `audited`, it writes an audit event (`SECURITY_RATE_LIMIT_HIT`, outcome `failure`). A `repeat` refusal writes only the audit line (`recordAuditLine`), not the stored row (`recordAudit`). Exported so services that charge a budget by hand can use it too.
- Internal helpers:
  - `budgetWindowMs`: a budget's own window, or the shared `NODE_RATE_LIMIT_WINDOW_MS` when it says `'shared'`.
  - `secondsUntil`: whole seconds until reset, minimum 1.
  - `infoSlotOf`: the request property holding a budget's `RateLimitInfo`, `rateLimit:<namespace>` by default.
  - `announceBudget`: appends the `RateLimit-Policy` and `RateLimit` headers.
  - `budgetLimit`: reads the limit through a per-namespace cached config reader.
  - `limiterLogger`: routes the library's warnings and errors to the app logger.

## Relationships
- `rate-limit-store.ts`: supplies the Redis-or-memory store; the escalation option is passed to it.
- `@infrastructure/http/config` (`src/infrastructure/http/config.ts`): `rateLimitConfig()` gives the shared window, and `rateLimitBudgetConfig()` gives the per-budget limit.
- `src/infrastructure/observability/audit.ts`: `recordAudit`, `recordAuditLine` and `coreAuditActions`.
- `src/infrastructure/observability/metrics-rate-limit.ts`: the `rateLimitRefusalsTotal` counter.
- `src/infrastructure/http/middlewares/antibot-log.ts`: `refuseAntibot` writes the 429 and records the refusal.
- `src/infrastructure/http/response.ts`: `generateRateLimited` and `rateLimitItem`.
- `src/infrastructure/http/request.ts`: `callerContextOf` gives the caller context for audit.
- `src/infrastructure/adapters/logger.ts`: the logger behind `limiterLogger`.
- `src/infrastructure/persistence/normalize-email.ts` and `src/infrastructure/security/pseudonymise.ts`: imported here (probably for key generation, in the part not shown).
- `src/modules/notes/rate-limits.ts`: a module-owned budget of the kind built through `buildRateLimiter`.
- `src/app/security.ts`: mounts these limiters. `installSecurity` mounts them before `installRequestContext` mounts the request logger.
- `scripts/docs/generate-rate-limit-budgets.ts`: documentation generator for the budgets.
- `src/app/config.ts` and `src/kernel/middlewares/authorizations.ts`: graph neighbors, but their interaction is not visible in the shown part of the file.

## Notes
- The headers `RateLimit-Policy` and `RateLimit` follow the IETF draft syntax. They are written by this file, not by `express-rate-limit`, because the library's `draft-8` writer always adds `pk`, a truncated unsalted hash of the caller's key. `Retry-After` is written by `rejectResponse`.
- Each budget records its info under its own request property, so a limiter that skips a request leaves nothing for a later one to misread. Stacked limiters each append their own header item.
- Audit levels (`audited`):
  - `true`: a stored row for every refusal.
  - `'first'`: a row for the first refusal of a key per window, and lines for later ones. This is best effort: during an outage each process counts alone, and a lost Redis reply can skip the count.
  - `false`: no row. The global brake uses this, to keep port scans from burying the audit trail in noise.
  - The metric and the log line are always recorded.
- Because these limiters are mounted before the request logger, a 429 short-circuits before anything else would record it. `refuseAntibot` is therefore what leaves a trace for every refusal.
- `uploadLimiter` keeps `skipSuccessfulRequests` off on purpose: the cost is CPU in the image pipeline, so an accepted upload is the expensive case.
- A budget charged by hand has no limiter info, so the caller passes the wait seconds; the fallback is 1.
- Budget limits are read at call time, so an environment change after the reader was built is honoured.
- The store falls back to counting in memory on a store error (per the header comment).
