---
source: src/modules/account/config.ts
source_sha256: ded612584054e59a5110f22d999618acab77e306b96f28d8aafc14f68726d77e
context_sha256: 9de7e568ee9d057073bb03bb4aa1d557708d63429996e5489f1c18595bca647b
generated_at: 2026-12-29T06:16:34.294341+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/config.ts

## Purpose
Holds the `account` module's configuration and the small helpers that depend on it. It covers the frontend links that confirmation emails carry, the lifetimes and dates of unconfirmed accounts, where built data exports are stored, the breached-password switches and the deletion and retention windows. The module owns this file because infrastructure (`frontend-link.ts`) turns a resolved template into a URL but must not know that `account` or its link kinds exist.

## Key elements
- `AccountLinkKind`: the union of six token-bearing link kinds: `verify`, `reset`, `setup`, `restore`, `email-change`, `email-undo`.
- `accountConfig`: the main `defineConfig` block, named `account`. It holds:
  - Eight `NODE_FRONTEND_LINK_*` templates (the six kinds plus the export and Terms links).
  - Password-reset and email-verify TTLs.
  - Inactive-account settings: `NODE_INACTIVE_ACCOUNT_DAYS` and `NODE_INACTIVE_MINIMISE_DAYS`.
  - Unverified-account days: reminder, delete and erase.
  - `NODE_ACCOUNT_EXPORT_TTL_DAYS`.
  - `NODE_ACCOUNT_DELETION_GRACE_DAYS`, limited to 1–31.
  - `NODE_ERASURE_LEDGER_RETENTION_DAYS`, default 220.
  - `NODE_TERMS_VERSION`.
  - A `check` that reports any reminder day that is not below the delete day.
- `exportStoreConfig`: the `exportStore` config. Its only field is `NODE_ACCOUNT_EXPORT_STORE_PATH`, which defaults to `tmp/storage/exports`.
- `breachedPasswordsConfig`: the `breached-passwords` config, with `NODE_PASSWORD_BREACH_LIST` (default on), `NODE_PASSWORD_BREACH_HIBP` (default off) and `NODE_PASSWORD_BREACH_HIBP_TIMEOUT_MS` (default 1500).
- `accountFrontendLink(kind, {locale, token})`: builds a link for one of the six kinds. It picks the env var through the internal `LINK_ENV_VAR` map and passes the token to `frontendLink`.
- `accountExportLink(locale)`: the link in the "export is ready" mail. It carries no token.
- `accountTermsLink(locale)`: a link to the Terms page, used in the setup mail.
- `deletionPurgeAt(requestedAt)`: the earlier of `requestedAt` plus the grace period and one calendar month later (UTC).
- `UnverifiedClock` and `unverifiedClock(from)`: the lock date (`unverifiedDueAt`) and the reminder dates (`unverifiedRemindersDue`). It returns `{}` when `NODE_UNVERIFIED_DELETE_DAYS` is 0.
- `unverifiedEraseAt(lockAt)`: the lock date plus `NODE_UNVERIFIED_ERASE_DAYS`.
- `unverifiedLinkEndsAt(lockAt)`: the erase date plus 7 days.
- `exportRetentionMs()` and `erasureLedgerRetentionMs()`: the retention periods in milliseconds, read from config each time they are called.

## Relationships
- `@infrastructure/config/define` and `fields`: provide `defineConfig` and the field builders (`text`, `int`, `ints`, `flag`) used to declare every config shape here.
- `@infrastructure/http/frontend-link`: provides `ownLinkRows` and `linkTemplate`, which read the module's `links` rows and supply the template defaults. It also provides `frontendLink`, which fills in the locale and token.
- `src/infrastructure/config/shared-rules/frontend-links.ts` is a graph neighbor. This file does not import it directly.
- `@domain-primitives/time`: provides `DAY_MS`, `HOUR_MS` and `oneCalendarMonthLaterUtc`.
- The `account` module's other files are graph neighbors, so they presumably read these configs and helpers. They are `emails.ts`, `jobs.ts`, `module.ts`, `consent-record.ts`, and the `account-deletion`, `breached-passwords`, `erasure-ledger`, `export-job`, `export-rows` and `export-store` services. The file itself doesn't show their usage.

## Notes
- `ownLinkRows('links', …)` reads the shared links file. A missing or misspelt row stops the boot.
- Tokens travel in the URL fragment (`#token=`), so they do not reach server logs, proxy logs or `Referer` headers.
- The grace period is capped at 31 days in code, not in the contract. Values below 7 can let a thief's deletion erase the account before the owner's email-undo link expires. `deletionPurgeAt` also enforces the one-calendar-month limit (GDPR Art. 12(3)), because 30 days can overrun a month when February is in the window.
- The erasure-ledger retention default (220 days) must outlast the oldest backup. Otherwise restoring that snapshot would bring back an account the ledger has already forgotten.
- The `AccountLinkKind` doc comment says six kinds, while the module header comment says four (verify, reset, restore, email-change). The code defines six.
- `accountConfig()` is called at use time inside each helper, so the helpers see config values when they run rather than when the module loads.
