---
source: src/infrastructure/http/middlewares/rate-limit.ts
source_sha256: c55f0d3af9f88d66b971f25b48adaf7b405ce294d083fded3560feac3cc72cad
context_sha256: 350037e78093baa408aae5cf3c113edfb5c09b3b71554f6529e43327cd760676
generated_at: 2026-12-29T06:06:53.920081+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/middlewares/rate-limit.ts

## Purpose
Holds the shared rate-limiting machinery and the three budgets that no single module owns: the global burst brake, the api-key budget and the image-upload budget. It also exposes the factory that every module's own `rate-limits.ts` budget is built through. Refusals use the shared error envelope instead of express-rate-limit's plain-text body.

## Key elements
- `DEFAULT_RATE_LIMIT_MAX`, `DEFAULT_UPLOAD_RATE_LIMIT_MAX` and `DEFAULT_API_KEY_RATE_LIMIT_MAX` are default ceilings. They are read from `infrastructureRateLimitData` in the generated `./rate-limits.generated`.
  - The global default applies when `NODE_RATE_LIMIT_MAX` is unset.
  - The upload budget is keyed per uploader: api key, else account, else address block.
  - The api-key budget is keyed per credential.
- `buildRateLimiter(budget)` turns a `RateLimitBudget` into an Express `RequestHandler` via `rateLimit(...)`. It does the following:
  - It uses `rateLimitStore(namespace, escalation?)`, with the escalation limit taken from `budgetLimit`.
  - It sets the window from `budgetWindowMs` and the limit from `budgetLimit`.
  - It turns off the library's standard and legacy headers.
  - It uses `refuseRateLimited(budget)` as the handler.
  - It routes the library's own diagnostics to `limiterLogger`.
  - It applies `skipSuccessfulRequests` and an optional custom `keyGenerator`.
  - The rest of the options are cut off in the provided content.
- `refuseRateLimited(budget, handChargedSeconds?)` returns the 429 handler. It does the following:
  - It calls `announceBudget` to write the headers.
  - It computes the wait from the limiter's info. For a budget charged by hand it uses the supplied seconds, or 1 if none were given.
  - It calls `recordBudgetRefusal`.
  - It answers through `refuseAntibot('rate-limit', …, 429, generateRateLimited(...).errors)`, with `details.policy` set to the budget namespace.
- `recordBudgetRefusal(budget, context, metadata, repeat)` always increments `rateLimitRefusalsTotal` for the budget namespace. If the budget is `audited`, it also records an audit event, `SECURITY_RATE_LIMIT_HIT` with outcome `failure`.
  - A `repeat` refusal writes only an audit line (`recordAuditLine`).
  - A first refusal writes a stored row (`recordAudit`).
- `budgetWindowMs`, `secondsUntil`, `infoSlotOf` and `announceBudget` are internal helpers.
  - `budgetWindowMs` returns the budget's own window, or `NODE_RATE_LIMIT_WINDOW_MS` when the budget says `'shared'`.
  - `secondsUntil` returns whole seconds until the window resets, with a minimum of 1.
  - `infoSlotOf` names the request property that holds the limiter's info, `rateLimit:<namespace>` by default.
  - `announceBudget` appends IETF-draft `RateLimit-Policy` and `RateLimit` header entries, one item per budget.
- `limiterLogger` forwards express-rate-limit's warnings and errors to the app `logger`.
- `budgetLimit(budget)` reads the budget's configured ceiling. It caches one typed config reader per namespace and reads the variable at call time.

## Relationships
- `rate-limit-store.ts` supplies the backing store. The store is Redis or memory, with an in-memory fallback on store error.
- `@infrastructure/http/config` provides `rateLimitConfig` and `rateLimitBudgetConfig`, which supply the window and per-budget limits.
- `@infrastructure/http/response` provides `generateRateLimited` and `rateLimitItem`.
- `@infrastructure/http/request` provides `callerContextOf`.
- `antibot-log.ts` provides `refuseAntibot`, which sends the 429 response and logs the refusal.
- `@infrastructure/observability/audit` provides `recordAudit`, `recordAuditLine` and `coreAuditActions`.
- `metrics-rate-limit.ts` provides the `rateLimitRefusalsTotal` counter.
- `@infrastructure/adapters/logger` provides the `logger` behind `limiterLogger`.
- `normalize-email.ts` and `pseudonymise.ts` are imported, along with `isIPv4` and `ipKeyGenerator`. They are most likely used for key generation in the part of the file that is cut off.
- `src/app.ts` mounts the global limiter before the request logger is installed. A 429 from the global brake would therefore have no other trace, which is why every refusal goes through `refuseAntibot`.
- `scripts/docs/generate-rate-limit-budgets.ts` and `scripts/audit/rate-limit-keys/SKILL.md` are related through the dependency graph. Their exact interaction isn't visible in the provided content.

## Notes
- The headers are written by this file rather than by express-rate-limit. Its `draft-8` writer always adds `pk`, a truncated unsalted hash of the caller's key, which identifies the caller. Here `pk` is never sent.
- `audited` has three modes:
  - `true` stores a row for every refusal.
  - `'first'` stores a row for the first refusal of a key per window and a line for the rest. This is not guaranteed. In an outage each process counts alone, and a lost Redis reply can skip a number, so a window may have lines and no row.
  - `false` leaves no row. The global brake uses this.
  - The metric and the audit line are always there.
- The upload budget deliberately leaves `skipSuccessfulRequests` off. The cost is CPU (the `worker.image.digest` pipeline), so a well-formed upload is the expensive case.
- Each budget stores its limiter info in its own request slot, so a limiter that skips a request leaves nothing for a later one to misread.
- express-rate-limit's `logger` option requires version 8.5.0 or later. The library warns once per limiter if `X-Forwarded-For` arrives while `trust proxy` is off, because every caller then shares one bucket.
- See `docs/understand/security.md#the-rate-limit-budgets`.
