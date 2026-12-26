---
source: src/modules/account/mail-budget.ts
source_sha256: 237b1e7c9a5a2252d0573fe80e4a841ff1fc03d3819c7d3e860390cb9f2c86d2
context_sha256: eb993ed74087500f51accb99dc0143860d901a3fca5f12ede71df76dac2cc373
generated_at: 2026-12-24T23:56:18.066645+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/mail-budget.ts

## Purpose
Defines the per-recipient mail budget. It caps how many mails the app sends to one mailbox per day, whichever flow triggers them. Signup, password reset, email change, both resends and a data export can each be aimed at a stranger's address. A budget on the caller bounds the caller, not the victim, and a `+tag` makes every attempt look like a new address. The account-deletion mail is not charged, because it goes to the caller's own address behind fresh auth.

## Key elements
- `MAIL_RECIPIENT_BUDGET` (`RateLimitBudget`): spreads `accountRateLimitData.mailRecipient` (imported from `./rate-limits.generated`) and adds a `keyedBy` description. The module doc describes a 24-hour window with a maximum of 10 (`NODE_MAIL_RECIPIENT_RATE_LIMIT_MAX`).
- `mailRecipientRefusal(address, context)`: the service-side door. It charges one mail against `address`. It returns `undefined` if the mail fits. Otherwise it records the refusal against the `CallerContext` and returns a 429 `ResponseReject` with `details.policy` set to the budget namespace. Services use it when they chose the recipient themselves.
- `mailRecipientLimiter`: the route-side Express `RequestHandler`. It reads `email` from the request body. If none is named, it calls `next()`, since nothing will be mailed and validation handles it. Otherwise it charges the budget and either calls `next()` or answers the shared 429 envelope.
- `chargeMailRecipient` (private): computes the key as `pseudonymise('rate-limit', canonicalMailbox(address))` and calls `chargeBudget`.

## Relationships
- `src/infrastructure/http/middlewares/rate-limit.ts`: supplies `chargeBudget`, `recordBudgetRefusal`, `readBodyField`, `refuseRateLimited` and the `BudgetCharge` type. All the charging and refusal mechanics live there.
- `src/infrastructure/persistence/normalize-email.ts` (`canonicalMailbox`): canonicalizes the address, dropping `+tag` and, for Gmail, dots.
- `src/infrastructure/security/pseudonymise.ts`: pseudonymises the canonical mailbox, so the stored key is not the raw address.
- `src/infrastructure/http/response.ts`: `generateRateLimited` builds the 429 reject, and `ResponseReject` is the return type.
- `src/modules/account/rate-limits.ts`: the budget's numeric data comes from the generated rate-limits module that this file imports.
- `src/types/rate-limit-budget.ts` and `src/types/auth-context.ts` (via `@types`): `RateLimitBudget` and `CallerContext` are the types used by the budget and the refusal function.
- Per the module doc, the budget is meant for `src/modules/account/routes.ts` (the limiter on routes whose body names the address) and for the `email-change`, `export` and `verification` services (the refusal function).
- `src/modules/account/tests/integration/mail-recipient-budget.test.ts` covers this behaviour.

## Notes
- The key is the canonical mailbox, so variants like `a+x@…` and `a+y@…` share one budget.
- The window is 24 hours on purpose: the module doc says a per-minute window lets a slow drip through.
- `mailRecipientLimiter` should be mounted before the controller, so a refused request never reaches the code that sends. It should also come after the route's human-challenge-free limiters.
- A body with no `email` field passes the limiter without being charged.
