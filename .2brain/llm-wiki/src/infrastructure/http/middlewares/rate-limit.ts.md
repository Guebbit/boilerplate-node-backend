---
source: src/infrastructure/http/middlewares/rate-limit.ts
source_sha256: c13b562d482f357d0ad2891a36d3487e27fea9311bc95dfa29ce40f75b872e5b
context_sha256: ac5f77c6171c9523b9e4b1db3a36cb834786bb987dd1587d12b2bb428079975c
generated_at: 2026-12-24T04:22:32.089693+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/middlewares/rate-limit.ts

## Purpose
Holds the shared rate-limiting machinery for the HTTP layer, plus the three budgets that no single module owns: the global burst brake, the api-key budget, and the image-upload budget. Every module's own `rate-limits.ts` budget is built through the same factory, `buildRateLimiter`. Refusals answer through the shared error envelope, not express-rate-limit's plain-text body.

## Key elements
- `DEFAULT_RATE_LIMIT_MAX`, `DEFAULT_UPLOAD_RATE_LIMIT_MAX`, `DEFAULT_API_KEY_RATE_LIMIT_MAX` — default ceilings for the global (per address), upload (per uploader) and api-key (per credential) budgets. They are read from `infrastructureRateLimitData` in `./rate-limits.generated`.
- `rateLimiter`, `apiKeyLimiter`, `uploadLimiter` — the three limiters this file owns. They are named in the module header and defined beyond the visible part of the file.
- `buildRateLimiter(budget)` — turns a `RateLimitBudget` into an Express `RequestHandler` via `express-rate-limit`. Details:
  - The store comes from `rateLimitStore(namespace, escalation?)`.
  - The window comes from `budgetWindowMs`.
  - The limit comes from `budgetLimit`.
  - The library's own `standardHeaders` and `legacyHeaders` are off.
  - `handler` is `refuseRateLimited(budget)`.
  - `logger` is `limiterLogger`.
  - `skipSuccessfulRequests` defaults to false.
  - It accepts an optional `keyGenerator` from the budget.
- `refuseRateLimited(budget, handChargedSeconds?)` — builds the handler that answers a spent budget. It does the following:
  - Writes the `RateLimit-Policy` and `RateLimit` headers.
  - Computes the wait in seconds.
  - Records the refusal.
  - Responds 429 through `refuseAntibot('rate-limit', …)` with `generateRateLimited(...)` errors, carrying `details.policy`.
  - Takes an optional `handChargedSeconds` for budgets a service charges by hand, which have no limiter info to read.
- `recordBudgetRefusal(budget, context, metadata, repeat)` — always increments `rateLimitRefusalsTotal`. If the budget is `audited`, it records an audit event `SECURITY_RATE_LIMIT_HIT` with outcome `failure`. A `repeat` refusal writes only the audit line (`recordAuditLine`), not the stored row (`recordAudit`).
- Internal helpers:
  - `budgetWindowMs` — resolves the window, with `'shared'` meaning `NODE_RATE_LIMIT_WINDOW_MS`.
  - `secondsUntil` — whole seconds until reset, minimum 1.
  - `infoSlotOf` — names the request property that holds a budget's `RateLimitInfo`, defaulting to `rateLimit:<namespace>`.
  - `announceBudget` — appends the IETF-draft headers.
  - `limitReaders` and `budgetLimit` — a cached per-namespace config reader that is read at call time.
  - `limiterLogger` — routes the library's config warnings to the app logger.

## Relationships
- `rate-limit-store.ts` — supplies the Redis-or-memory store given to `rateLimit`.
- `@infrastructure/http/config` — provides `rateLimitConfig` (shared window) and `rateLimitBudgetConfig` (per-budget limit reader).
- `@infrastructure/observability/audit` and `metrics-rate-limit.ts` — receive the audit events and the `rateLimitRefusalsTotal` counter on each refusal.
- `antibot-log.ts` — `refuseAntibot` sends the 429 and logs every refusal.
- `@infrastructure/http/response` — provides `generateRateLimited` (the error envelope) and `rateLimitItem` (the `RateLimit` header item).
- `@infrastructure/http/request` — `callerContextOf` supplies the caller context for audit.
- `@infrastructure/adapters/logger` — receives the library's warnings and errors.
- `src/infrastructure/persistence/normalize-email.ts` and `src/infrastructure/security/pseudonymise.ts` — imported, most likely for building limiter keys. The keying code is not in the visible part of the file.
- `src/modules/notes/rate-limits.ts` — a module-owned budget that goes through `buildRateLimiter`.
- `src/app/security.ts` — mounts these limiters. The source says `installSecurity` mounts them before `installRequestContext`.
- `scripts/docs/generate-rate-limit-budgets.ts` — a docs generator. It is a graph neighbor, but the visible code doesn't show how it relates to this file.
- `src/app/config.ts` and `src/kernel/middlewares/authorizations.ts` — graph neighbors, but the visible code doesn't show how they interact with this file.

## Notes
- Header writing is done in `announceBudget`, not by express-rate-limit. The library's `draft-8` writer adds `pk`, a hash of the caller's key, which identifies the caller, so it is not sent.
- Each budget stores its info under its own request property, so a skipped limiter leaves nothing for a later one to misread. Stacked limiters each append their own header entry instead of overwriting.
- `audited` has three modes:
  - `true` stores a row for every refusal.
  - `'first'` stores a row for the first refusal of a key per window and only a line for later ones. This is not guaranteed: in an outage each process counts alone, and a lost Redis reply can skip the number.
  - `false` leaves no row, which is the case for the global brake.
- Limiters are mounted before the request logger, so `refuseAntibot` is the only place a 429 gets logged.
- Uploads keep `skipSuccessfulRequests` off because a well-formed upload is the expensive case, since the cost is CPU.
- Budget limits are read at call time, so environment changes after the reader is built are honoured.
- The store falls back to in-memory counting on a store error, according to the module header.
