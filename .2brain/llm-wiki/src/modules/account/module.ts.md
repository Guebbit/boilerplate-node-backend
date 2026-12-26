---
source: src/modules/account/module.ts
source_sha256: aae6333951897c438bb0a72e27a0800a0c0493e8068ce25f6ba843a37c9e28ea
context_sha256: dec963390158c16cb6e9ab39d0f2395e918d3440f3fecb2b8576b2d2c51b8052
generated_at: 2026-12-24T23:56:57.423127+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/module.ts

## Purpose
Manifest entry for the `account` module, which covers authentication and the account lifecycle: signup, login, refresh, password reset, logout everywhere, and two-step account deletion. It mounts the `/account` routes and registers the module's jobs, rate limits, config slices, personal-data handlers, worker consumer and domain-event subscriptions. It is a separate service over the same User record that `users` owns, and `/account` and `/users` are separate mounts.

## Key elements
- **`onRegistered(modules)`** runs once all enabled modules are known. It does three things:
  - Installs `accountAuthResolver` through `registerAuthResolver`.
  - Resolves every module's `personalData` sections with `resolvePersonalDataSections` and stores them with `setPersonalDataSections`.
  - Collects each module's optional `accountView` and passes the list to `setAccountViews`.
- **Default export** is an object that `satisfies AppModule`, with these fields:
  - `name: 'account'`.
  - `mounts`: `/account`, serving `router`.
  - `jobs`: `accountJobs`.
  - `publicConfig`: session config, OAuth providers and `termsVersion` for `GET /config`.
  - `rateLimits`: `accountRateLimits`.
  - `config`: the account, export-store, breached-passwords, session and OAuth config slices.
  - `reencrypt`: `reencryptTotpSecrets`. The TOTP secrets sit on the `users` document but are encrypted under this module's key.
  - `locales` and `templates`: the `locales` and `templates` directories next to this file.
- **`personalData`** has three sections:
  - `accountExports`: `collect` resolves `undefined`, so nothing is exported. `erase` calls `eraseExports`.
  - `sessions`: `collect` calls `exportSessions` (metadata only). `erase` calls `eraseSessionsAndTokens`, which also removes one-time tokens.
  - `erasureLedger`: `collect` resolves `undefined`. `erase` calls `recordErasure`, which writes the ledger row inside the erasure transaction.
- **`consumers`**: one `heavy` consumer on `WORKER_CHANNELS.ACCOUNT_EXPORT`. It runs `runExportJob`, validates payloads with `AccountExportJobPayloadSchema`, and uses `prefetch: 1`.
- **`subscribe()`** registers four domain-event handlers:
  - `USER_SETUP_REQUESTED`: loads the user through `accountUserService` and calls `requestAccountSetup`. If the user is gone, the request is dropped.
  - `USER_DEACTIVATED`: calls `revokeFor('deactivation', userId)`, which revokes one-time links.
  - `USER_DELETION_CANCELED`: calls `handleRestoredByStaff`.
  - `ACCOUNT_ANALYTICS_CONSENT_WITHDRAWN`: calls `resolveAnalyticsProvider().forget(userId)`.

## Relationships
- `@kernel/registry`: provides the `AppModule` type and `resolvePersonalDataSections`.
- `@kernel/authentication`: `registerAuthResolver` installs the resolver the app's guards use.
- `@kernel/events`: `onDomainEvent` is used for the subscriptions.
- `src/infrastructure/observability/analytics/index.ts`: `resolveAnalyticsProvider().forget` is called when analytics consent is withdrawn.
- `./events`: defines `ACCOUNT_ANALYTICS_CONSENT_WITHDRAWN`.
- `./config`, `./oauth/config`, `./rate-limits`, `./routes`, `./jobs`: supply the config slices, rate limits, router and jobs wired into the manifest.
- `./consent-record`: supplies `termsVersion`.
- `./services/account-deletion`: supplies `handleRestoredByStaff`.
- `./services/erasure-ledger`: supplies `recordErasure`.
- `@modules/users` and `@modules/users/friends/account`: supply the user events and `accountUserService`.
- The related files `src/modules/access/module.ts` and `shared/rules/jobs.yaml` have no direct interaction visible in this file.

## Notes
- The auth resolver is registered in `onRegistered`, not at import time. Importing this file does not install it. Only a module that `registerModules` runs `onRegistered` for does.
- The User document is shared with `users`. Credentials stay on it on purpose, so schema changes need agreement on both sides.
- `POST /account/export` reaches other modules' data only through their `personalData` sections. This module resolves the list in `onRegistered` and hands it to `src/modules/account/services/personal-data-registry.ts`. The export worker assembles only what it is given. The coupling does not appear in the import graph.
- The export is a copy of what the sections already say, so the `accountExports` section contributes no data.
- If the analytics `forget` call rejects, the dispatch fails. The outbox retries it and parks it as `dead`, which alerts.
- The `worker.account.export` queue is declared in `./asyncapi.internal.yaml`.
