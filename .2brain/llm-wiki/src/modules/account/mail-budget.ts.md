---
source: src/modules/account/mail-budget.ts
generated_at: 2026-12-14T11:14:25.344908+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/mail-budget.ts

## Purpose
Defines the per-recipient daily mail budget. It caps how many mails the app sends to one mailbox, whichever flow triggers them: signup, password reset, email change, both resends and data export. A budget keyed on the caller bounds the caller and not the victim, and a `+tag` makes every attempt look like a new address. This file keys the budget on the recipient's canonical mailbox instead. The account-deletion mail is not charged, because it goes to the caller's own address behind fresh auth.

## Key elements
- `MAIL_RECIPIENT_BUDGET` (`RateLimitBudget`): spreads `accountRateLimitData.mailRecipient` (from `./rate-limits.generated`) and adds a `keyedBy` description. The module doc gives a 24-hour window and a max of 10, set by `NODE_MAIL_RECIPIENT_RATE_LIMIT_MAX`. Those values come from the generated data, not from this file.
- `chargeMailRecipient` (private): canonicalises the address with `canonicalMailbox`, pseudonymises it with `pseudonymise('rate-limit', …)`, and spends one unit via `chargeBudget`. It returns a `BudgetCharge` with `allowed` and `retryAfterSeconds`.
- `mailRecipientRefusal(address, context)`: the service-side door. It resolves to `undefined` when the mail fits the budget. Otherwise it calls `recordBudgetRefusal` against the `CallerContext` and returns a `generateRateLimited` rejection with `details.policy` set to the budget namespace.
- `mailRecipientLimiter`: the route-side Express middleware. It reads `email` from the request body with `readBodyField`. If none is named, it calls `next()` and leaves validation to answer. Otherwise it charges the budget and either calls `next()` or answers 429 through `refuseRateLimited`.

## Relationships
- `src/infrastructure/http/middlewares/rate-limit.ts`: supplies `chargeBudget`, `recordBudgetRefusal`, `readBodyField`, `refuseRateLimited` and the `BudgetCharge` type.
- `src/infrastructure/http/response.ts`: supplies `generateRateLimited` and the `ResponseReject` type.
- `src/infrastructure/persistence/normalize-email.ts`: `canonicalMailbox` strips `+tag` and, for Gmail, dots.
- `src/infrastructure/security/pseudonymise.ts`: pseudonymises the key so raw addresses are not used as budget keys.
- `src/modules/account/rate-limits.ts`: the budget's numbers come from `accountRateLimitData`, imported from `./rate-limits.generated`.
- `src/types/index.ts`, `src/types/rate-limit-budget.ts` and `src/types/auth-context.ts`: provide `RateLimitBudget` and `CallerContext`, imported from `@types`.
- Neighbors that likely call it, based on the module doc's flow list (their code isn't shown here): `src/modules/account/routes.ts` (mounts `mailRecipientLimiter` on routes whose body names an address, such as signup and reset), and `src/modules/account/services/email-change.ts`, `src/modules/account/services/export.ts` and `src/modules/account/services/verification.ts` (call `mailRecipientRefusal`).
- `src/modules/account/tests/integration/mail-recipient-budget.test.ts`: the integration test for this budget.

## Notes
- Choose the door by who picks the recipient. Use `mailRecipientLimiter` when the request body names the address. Use `mailRecipientRefusal` when a service picks it, such as the stored address of a resend or a requested new address.
- A body with no `email` field passes the limiter, since nothing will be mailed.
- The limiter is meant to be mounted after the route's human-challenge-free limiters and before the controller, so a refused request never reaches the code that sends.
- The window is 24 hours on purpose, because a per-minute window lets a slow drip through.
- The limiter's declared type is `RequestHandler`, but its code path returns a promise or `undefined`, and it has no rejection handler of its own.
- See `docs/understand/security.md#the-rate-limit-budgets`.
