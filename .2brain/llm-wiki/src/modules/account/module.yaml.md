---
source: src/modules/account/module.yaml
source_sha256: 70012c396362ddbe50d2cd745b56677ccfe68fa997cf0f617c170efe6035aefb
context_sha256: d6f749d6d4f9217ca533bf0138f665e0058bf641642f33bd2f040f6fdba04bfa
generated_at: 2026-12-29T06:19:11.314701+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/module.yaml

## Purpose
Declarative manifest for the `account` module, which answers "who is making this request": signup, login, sessions, two-factor, OAuth and the account lifecycle. It sets the module's metadata (subdomain, tags, floor, dependencies) and declares its rate-limit budgets and scheduled jobs.

## Key elements
- **Metadata**: `subdomain: generic`, `tags: [tier:core]`, `floor: people`.
- **`dependsOn`**: `access` (for `rolesOf`, `holdsStaffRole`, `grantableRoles`) and `users` (the `User` document, described as the repo's one shared kernel).
- **`rateLimits`**: each entry has `name`, `namespace`, `environmentVariable`, `defaultMax`, `windowMs`, `bounds` (what the budget protects against) and `audited: true`. Groups:
  - **Mail**: `mailRecipient`. Limits mails to one mailbox to 10 per day.
  - **Credential guesses**: `credentialsIdentity` (per account, 10), `credentialsDevice` (failing device cookie, 10), `credentialsAddress` (30), `credentialsBlock` (per address block, 100) and `credentialsSignedIn` (per signed-in account, for `/password` and `/reauth`, 10). All use a 15-minute window.
  - **Password checks**: `passwordCheck` (20) and `passwordCheckBlock` (60).
  - **Signup**: `signupIdentity` (5), `signupAddress` (15) and `signupBlock` (40).
  - **Password reset**: `resetIdentity` (5), `resetAddress` (15) and `resetBlock` (40).
  - **MFA**: `mfaChallenge` (5 guesses per live challenge, 10 minutes), `mfaSend` (3 deliveries per login challenge, 10 minutes) and `mfaAccountSend` (5 per signed-in account, 1 hour).
- **`jobs`**: scheduled reapers, each with a cron `schedule` and a `summary`:
  - `reap:inactive-accounts` (`5 2 * * *`): minimises inactive accounts. With deletion enabled, it warns, then soft-deletes, then hard-deletes.
  - `reap:previous-emails` (`7 2 * * *`): forgets previous-email and undo data once the undo window ends.
  - `reap:account-exports` (`9 2 * * *`): deletes built data exports past `NODE_ACCOUNT_EXPORT_TTL_DAYS`.
  - `reap:scheduled-deletions` (`13 * * * *`, `staleAfter: 172800`): erases accounts whose deletion grace period has run out, then mails the goodbye.
  - `reap:unverified-accounts` (`17 * * * *`, `staleAfter: 172800`): reminds, then locks, then erases accounts whose address was never confirmed.

## Relationships
- `src/modules/account/module.ts` and `src/modules/account/rules.yaml` are the neighbors. This file's content doesn't show how either one uses it.
- The comments reference `rate-limits.ts` (for `escalation`) and `rate-limits.test.ts`. The test pins that a challenge window never ends before the challenge it bounds.
- The `access` and `users` modules are declared dependencies.

## Notes
- `windowMs: shared` means the budget uses the shared browsing window (a minute by default) instead of its own duration. The 15-minute, 10-minute, 1-hour and 1-day windows are set explicitly.
- Signup and reset budgets are spent by success rather than failure. Signup has no account to key a failure budget on, and `postResetRequest` always answers 204 to prevent account enumeration.
- Account-lockout behavior (from the `credentialsIdentity` comments):
  - A repeat lockout of the same account lasts twice as long as the last, up to 8x.
  - A browser carrying the account's familiar-device cookie skips this budget, so spending it cannot lock the owner out.
  - Requests that name no account are bounded only by the address budgets.
- `credentialsSignedIn` has a trade-off. A stolen session that spends the budget also refuses the owner's other sessions until the window ends.
- The MFA challenge budgets bucket on the longer challenge tier, `MFA_CHALLENGE_DELIVERED_TTL_MS`.
- Each limit's `defaultMax` can be overridden through its `environmentVariable`.
- The two `staleAfter` values (172800) are on the hourly jobs only. The file doesn't state their unit.
