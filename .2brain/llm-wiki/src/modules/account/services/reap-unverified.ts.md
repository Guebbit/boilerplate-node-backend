---
source: src/modules/account/services/reap-unverified.ts
source_sha256: 1077d482736dfb8ee8cb520a164529ad7d2f2aa05c6351ea2a6f0f96167cf53c
context_sha256: ed6c2a95b112ba67ff8a9126bacbd8c783442ff25a1c54a7436af7a710d97345
generated_at: 2026-12-29T06:23:28.337475+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/reap-unverified.ts

## Purpose
Implements the hourly `reap:unverified-accounts` job. It ends accounts whose email address was never confirmed, in this order: reminder mails, then a lock, then erasure. Confirming the address stops the process. The file's header links to `docs/understand/data-retention-accounts.md#never-confirmed-locked-then-erased`.

## Key elements
- **`reapUnverifiedAccounts()`** is the only export. It runs one pass and returns `UnverifiedReapCounts`. It takes `now` from app time, not database time. The caller must register every module's erase hooks, boot translations, and own the job lease.
  - If `NODE_UNVERIFIED_DELETE_DAYS` is `0`, it calls `forgetUnverifiedClocks(true)`, logs that the job is disabled, and returns without doing anything else.
  - Otherwise it calls `forgetUnverifiedClocks(false)`, then runs four stages in order:
    1. **Start:** gives dates to unconfirmed accounts that have none, using `unverifiedClock(now)`.
    2. **Remind:** sends reminders to accounts whose reminder is due.
    3. **Lock:** locks accounts whose lock date has come, with an erase date from `unverifiedEraseAt(now)`.
    4. **Erase:** erases locked accounts whose erase date has come.
- **`UnverifiedReapCounts`** is the result type. Its fields are `started`, `reminded`, `skipped`, `locked`, `erased` and `failed`.
- **`stage()`** (private) runs a step on each account in turn. If a step throws, it logs the error and counts the account as `failed`, then moves on to the next account. The next run retries failed accounts.
- **`remind()`** (private) sends one reminder:
  1. Looks up the account, and returns `skipped` if it is gone.
  2. Checks the mailbox budget with `mailRecipientRefusal` for the pending email, or the account email if none is pending. A refusal returns `skipped`.
  3. Calls `claimWithLink`.
  4. Sends the mail through `sendAccountMail` using `unverifiedReminderEmail`.
- **`claimWithLink()`** (private) runs in one `withTransaction`. It claims the reminder with `claimUnverifiedReminder`. It then issues a verification link with `issueVerificationLink`. The token type is `EMAIL_CHANGE_TOKEN_TYPE` if the account has a pending email, and `EMAIL_VERIFY_TOKEN_TYPE` if not. The link and the claim therefore succeed or fail together.

## Relationships
- **`@modules/users/friends/account` (`accountUserService`)** does all account reads and writes: finding accounts per stage, starting and forgetting clocks, claiming reminders, and locking and erasing. `UserDocument` comes from `@modules/users`.
- **`../config`** supplies `accountConfig()`, `unverifiedClock` and `unverifiedEraseAt`.
- **`../emails`** supplies `unverifiedReminderEmail` and `recipientLocale`.
- **`../mail-budget`** supplies `mailRecipientRefusal`, the per-mailbox budget check.
- **`./mail`** supplies `sendAccountMail`.
- **`./verification`** supplies `issueVerificationLink`.
- **`../token-types`** supplies the two token type constants.
- **`@infrastructure/runtime/database`** supplies `withTransaction`.
- **`@infrastructure/adapters/logger`** is used for per-account errors and run summaries.
- **`@kernel/permissions`** supplies `systemCallerContext('User')`, passed to the budget check and to the lock and erase calls.
- **`../jobs`** is a graph neighbor. The header says the `reap:unverified-accounts` job runs this function, and the caller owns the lease.

## Notes
- **Claim before mail.** The reminder is claimed before the mail is sent. A crash in between loses one reminder instead of sending it twice.
- **Budget refusal.** When the mailbox budget refuses, nothing is claimed, so the next run tries again and the clock keeps running.
- **Reminder content.** The reminder mail never includes the user's name, because nobody has proven the mailbox and a username is text its owner chose.
- **Email-change links.** The link is tied to `pendingEmail` as its `address`, because an email-change link proves only the address it was mailed to.
- **Skips.** A `skipped` outcome covers an exhausted mailbox budget or an account that changed, such as a lock or erase that returns falsy.
- **Releases.** The header says clocks are released for banned accounts, or accounts locked by somebody else. The code only shows this as `forgetUnverifiedClocks(false)`.
