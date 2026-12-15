---
source: src/modules/account/config.ts
source_sha256: 19e7d08aa1b527269e6a126dca98c72eea08bf9da943c218cdb931e8265e796f
context_sha256: 9de7e568ee9d057073bb03bb4aa1d557708d63429996e5489f1c18595bca647b
generated_at: 2026-12-14T11:10:32.506965+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/config.ts

## Purpose

Holds the `account` module's configuration: the frontend link templates that confirmation emails carry, token lifetimes, data-export and erasure retention, the deletion grace period, the Terms version, and the breached-password switches. It exists so that `src/infrastructure/http/frontend-link.ts`, which only turns a resolved template into a URL, never has to know about account-specific link kinds.

## Key elements

- `AccountLinkKind`: type for the six token-bearing link kinds (`verify`, `reset`, `setup`, `restore`, `email-change`, `email-undo`).
- `accountConfig`: `defineConfig` named `account`. It contains:
  - eight `NODE_FRONTEND_LINK_*` templates (verify, reset, setup, restore, email-change, email-undo, export, terms), defaulting to rows read from the shared links file;
  - `NODE_PASSWORD_RESET_TTL_MS` (default 1 hour) and `NODE_EMAIL_VERIFY_TTL_MS` (default 1 day);
  - `NODE_INACTIVE_ACCOUNT_DAYS` (default 0) and `NODE_INACTIVE_MINIMISE_DAYS` (default 1095);
  - `NODE_ACCOUNT_EXPORT_TTL_DAYS` (default 7);
  - `NODE_ACCOUNT_DELETION_GRACE_DAYS` (default 30, max 31);
  - `NODE_ERASURE_LEDGER_RETENTION_DAYS` (default 220);
  - `NODE_TERMS_VERSION` (default `'1'`).
- `exportStoreConfig`: `defineConfig` named `exportStore`. It holds `NODE_ACCOUNT_EXPORT_STORE_PATH`, defaulting to `tmp/storage/exports`.
- `breachedPasswordsConfig`: `defineConfig` named `breached-passwords`. It holds `NODE_PASSWORD_BREACH_LIST` (default on), `NODE_PASSWORD_BREACH_HIBP` (default off) and `NODE_PASSWORD_BREACH_HIBP_TIMEOUT_MS` (default 1500).
- `accountFrontendLink(kind, { locale, token })`: builds a tokenised link for one of the six kinds by looking up its env var and passing the template to `frontendLink`.
- `accountExportLink(locale)`: link for the "export ready" mail. It carries no token.
- `accountTermsLink(locale)`: link to the Terms page, used in the setup mail.
- `deletionPurgeAt(requestedAt)`: returns the earlier of `requestedAt + grace days` and one calendar month later at 00:00 UTC.
- `exportRetentionMs()`: export TTL in milliseconds.
- `erasureLedgerRetentionMs()`: erasure-ledger retention in milliseconds.

## Relationships

- **`@infrastructure/config/define` and `fields`**: supply `defineConfig` and the `text`, `int` and `flag` field builders used for all three config objects.
- **`@infrastructure/http/frontend-link`**: supplies `ownLinkRows` and `linkTemplate` to read the module's link rows, and `frontendLink` to build the final URLs.
- **`@domain-primitives/time`**: supplies `DAY_MS`, `HOUR_MS` and `oneCalendarMonthLaterUtc` for TTL defaults and purge-date calculation.
- The other `src/modules/account/*` neighbors (`emails.ts`, `jobs.ts`, `module.ts`, `consent-record.ts`, and the services for account deletion, breached passwords, the erasure ledger, and export job, rows and store) are the module's own code. The file header says each setting is read only by this module. Their individual calls are not visible in this file.

## Notes

- `ownLinkRows` is declared with eight rows. A missing or misspelt row stops the boot.
- Tokens ride in the URL fragment (`#token=`), so they never reach server logs, proxy logs or `Referer` headers.
- `deletionPurgeAt` applies both the grace days and the one-calendar-month cap. The cap is there because 30 days can overrun one month when February is in the window, and GDPR Art. 12(3) requires erasure within one month.
- The 31-day max on the grace setting is enforced in code, not in the API contract.
- The 220-day ledger retention default is meant to outlast the oldest backup (6 monthly snapshots plus a margin). Otherwise a restore could bring back an account the ledger has already forgotten.
- `exportRetentionMs` and `erasureLedgerRetentionMs` read config on each call, so changes apply to the next export built and the next reaper run.
- `LINK_ENV_VAR` is typed `satisfies Record<AccountLinkKind, string>`, so adding a link kind without an env var is a type error.
