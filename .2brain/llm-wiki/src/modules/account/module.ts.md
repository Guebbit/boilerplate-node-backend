---
source: src/modules/account/module.ts
source_sha256: 6e820a91a145fe5d551b9dad5866b0d6a53b2bf10b425b61a450e1517a6842e8
context_sha256: d4472876a6ecea908edaa1f7fcacfff578018c115d78bc287a248328c1e1b393
generated_at: 2026-12-29T06:19:01.157404+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/module.ts

## Purpose
Manifest entry for the `account` module. It covers authentication and the account lifecycle: signup, login, refresh, password reset, logout everywhere, and two-step account deletion. It wires routes, config slices, jobs, queue consumers, personal-data hooks and domain-event subscriptions into the app's module registry. It is a separate service over the same `users` record, mounted at `/account` rather than `/users`.

## Key elements
- **default export** (`satisfies AppModule`): the module manifest.
  - `name: 'account'` and `mounts: [{ basePath: '/account', routes: router }]`.
  - `jobs: accountJobs`.
  - `rateLimits: accountRateLimits`.
  - `config`: the slices from `accountConfig`, `exportStoreConfig`, `breachedPasswordsConfig`, `sessionConfig` and `oauthConfig`.
  - `reencrypt: reencryptTotpSecrets`: TOTP secrets live on the `users` document but are encrypted under this module's key.
  - `locales` and `templates`: directories next to the file.
- **`publicConfig`**: returns the session config, OAuth providers and Terms version for `GET /config`.
- **`personalData`**: three sections.
  - `accountExports`: `collect` returns `undefined`, so nothing is exported. `erase` calls `eraseExports`.
  - `sessions`: `collect` calls `exportSessions` (metadata only). `erase` calls `eraseSessionsAndTokens`, which also removes one-time tokens.
  - `erasureLedger`: `collect` returns `undefined`. `erase` calls `recordErasure`, which writes the ledger row inside the erasure transaction.
- **`consumers`**: handles the `WORKER_CHANNELS.ACCOUNT_EXPORT` queue (`worker.account.export`) with `runExportJob`. It uses kind `heavy`, validates payloads with `AccountExportJobPayloadSchema`, and sets `prefetch: 1`.
- **`onRegistered(modules)`**: runs once all enabled modules are known. It does three things:
  - registers `accountAuthResolver` through `registerAuthResolver`;
  - resolves the export section list with `resolvePersonalDataSections(modules)` and stores it through `setPersonalDataSections`;
  - collects each module's `accountView` and passes them to `setAccountViews`.
- **`subscribe()`**: registers four domain-event handlers.
  - `USER_SETUP_REQUESTED` calls `requestAccountSetup`.
  - `USER_DEACTIVATED` calls `revokeFor('deactivation', userId)`, which revokes the one-time links that outlive the session end.
  - `USER_DELETION_CANCELED` calls `handleRestoredByStaff`.
  - `ACCOUNT_ANALYTICS_CONSENT_WITHDRAWN` calls `resolveAnalyticsProvider().forget(userId)`.

## Relationships
- **`@kernel/registry`**: supplies the `AppModule` type and `resolvePersonalDataSections`. Each module declares its own `personalData`, and this module resolves the combined list.
- **`@kernel/authentication`**: `registerAuthResolver` installs the account resolver, which the app's guards rely on.
- **`@kernel/events`**: `onDomainEvent` is used for the subscriptions.
- **`@modules/users`**: this module imports the `USER_SETUP_REQUESTED`, `USER_DEACTIVATED` and `USER_DELETION_CANCELED` events from it. The two modules share the `users` User document, a link the import graph doesn't show.
- **`./events`**: defines `ACCOUNT_ANALYTICS_CONSENT_WITHDRAWN`.
- **`@infrastructure/observability/analytics`**: `resolveAnalyticsProvider` supplies the provider that forgets a user on consent withdrawal.
- **`./config`, `./session/config`, `./oauth/config`**: provide the config slices.
- **`./rate-limits`, `./jobs`, `./routes`, `./consent-record`**: provide the rate limits, jobs, router and `termsVersion`.
- **`./services/*` and `./session/*`**: hold the implementations. The resolver is in `./session/resolver.ts` and the export job is in `services/export-job.ts`.
- **`module.yaml` and the `shared/rules` YAML files**: these are graph neighbors, but this file doesn't reference them directly.
- **`src/modules/access/module.ts`**: also a graph neighbor, but this file doesn't import it.

## Notes
- The auth resolver is installed in `onRegistered`, not at import time, so importing the file (for a type or in a test) doesn't register it.
- The resolver rejects a bad token. For a token whose user is gone it resolves `undefined`. The guard answers both with 401, and only the trail tells them apart.
- `POST /account/export` has no import-graph link to the other modules. Their sections reach the export worker only through the registry list set in `onRegistered`.
- This module owns `accountexports`, `sessions`, `verificationtokens` and `erasureledgers`. The User document is shared with `users`, so a schema change there has to be agreed by both modules. Credentials stay on it on purpose.
- The `queue` is declared in `./asyncapi.internal.yaml`.
- The header links to `docs/modules/account.md#one-module` and `docs/modules/account-two-factor.md#what-the-user-document-carries`.
