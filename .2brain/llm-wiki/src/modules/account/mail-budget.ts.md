---
source: src/modules/account/mail-budget.ts
source_sha256: 70fca0954070834edcd74ff36826ab80ef4df38dd6cf9fdc565f01842fe485bb
context_sha256: a84c1c86b2a2bece8ccf343cd2f0343fd45399666733b9779c58e14ff56faf31
generated_at: 2026-12-29T06:18:25.871980+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/mail-budget.ts

## Purpose
Defines the per-recipient daily mail budget. It caps how many mails the app sends to a single mailbox, whichever flow triggers them. Signup, password reset, email change, both resends, a data export and the unconfirmed-address reminder can all be aimed at a stranger's address. A budget keyed on the caller would bound the caller but never the victim. The key is the canonical mailbox, so `+tag` variants don't look like new addresses. The account-deletion mail is not charged: it goes to the caller's own address behind fresh auth.

## Key elements
- `MAIL_RECIPIENT_BUDGET` (`RateLimitBudget`): spreads `accountRateLimitData.mailRecipient` from `./rate-limits.generated` and adds a `keyedBy` description. The module header documents a 24-hour window and a max of 10 (`NODE_MAIL_RECIPIENT_RATE_LIMIT_MAX`).
- `chargeMailRecipient` (private): canonicalises the address with `canonicalMailbox`, pseudonymises it with `pseudonymise('rate-limit', …)`, and spends one unit through `chargeBudget`.
- `mailRecipientRefusal(address, context)`: the service-side door. It returns a 429 `ResponseReject` when the budget is spent, or `undefined` when the mail may be sent. A refusal is recorded against the caller via `recordBudgetRefusal`. It is for services that chose the recipient themselves, so no request body names it.
- `mailRecipientLimiter`: the route-side Express middleware. It charges the address in the body's `email` field. A request with no `email` passes through to validation. A refusal goes through `refuseRateLimited`. It is meant to be mounted before the controller, so a refused request never reaches the code that sends.

## Relationships
- **`infrastructure/http/middlewares/rate-limit`**: supplies `chargeBudget`, `recordBudgetRefusal`, `readBodyField`, `refuseRateLimited` and the `BudgetCharge` type, which do the actual counting and the 429 handling.
- **`infrastructure/http/response`**: `generateRateLimited` builds the service-side 429, with `details.policy` set to the budget namespace. `ResponseReject` is its return type.
- **`infrastructure/persistence/normalize-email`**: `canonicalMailbox` produces the budget key.
- **`infrastructure/security/pseudonymise`**: hashes the canonical mailbox so the raw address isn't used as the key.
- **`./rate-limits.generated`**: the source of the budget's data. `rate-limits.ts` is a neighbor in the same area.
- **`@types`** (`CallerContext`, `RateLimitBudget`): the types used in the signatures.
- **Consumers**: the account `routes.ts` and the `email-change`, `export`, `reap-unverified` and `verification` services are the neighbors that would use one of the two doors. This file doesn't show which door each one uses. The integration tests `mail-recipient-budget.test.ts` and `reap-unverified.test.ts` cover the behavior.

## Notes
- Use `mailRecipientLimiter` only where the body carries `email`. Any flow where the service picks the recipient must call `mailRecipientRefusal` instead.
- The window is 24 hours rather than per-minute, because a short window lets a slow drip through.
- Only the budget is enforced here. Details are in `docs/understand/security.md#the-rate-limit-budgets`.
