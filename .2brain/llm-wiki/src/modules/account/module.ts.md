---
source: src/modules/account/module.ts
source_sha256: b1c069b65e67115d59d6040614d3a010eeca5c369eb140991a7ee80e1180fc3b
context_sha256: 30dd8533788ef4341f6451a1e0ed5e8d96795a859a892932be2e02c62d2af3df
generated_at: 2026-12-14T11:15:17.932700+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/module.ts

## Purpose
Manifest entry for the `account` module: authentication and the account lifecycle (signup, login, refresh, password reset, logout everywhere, two-step deletion). It mounts the `/account` routes, declares the module's config, jobs, rate limits, personal-data sections, and queue consumer, and wires event subscriptions. It is a separate service from `users` over the same User document.

## Key elements
- **`default` export** (`satisfies AppModule`): the manifest. Fields:
  - `name: 'account'`
  - `mounts`: the `router` at `/account`
  - `jobs`: `accountJobs`
  - `rateLimits`: `accountRateLimits`
  - `config`: the slices from `accountConfig`, `exportStoreConfig`, `breachedPasswordsConfig`, `sessionConfig` and `oauthConfig`
  - `reencrypt`: `reencryptTotpSecrets`
  - `locales` and `templates`: directories next to the file
- **`publicConfig`**: returns the session config, the OAuth providers and `termsVersion()` for `GET /config`.
- **`personalData`**: three sections.
  - `accountExports`: `collect` resolves `undefined`, so the section is omitted from exports. `erase` calls `eraseExports`.
  - `sessions`: `collect` calls `exportSessions` and `erase` calls `eraseSessionsAndTokens`. Erasing also removes the one-time tokens.
  - `erasureLedger`: `collect` resolves `undefined`. `erase` calls `recordErasure`, which runs inside the erasure transaction.
- **`consumers`**: one `heavy` consumer on `WORKER_CHANNELS.ACCOUNT_EXPORT`. It runs `runExportJob`, validates with `AccountExportJobPayloadSchema`, and uses `prefetch: 1`.
- **`onRegistered(modules)`**: runs once all enabled modules are known. It does three things:
  - registers `accountAuthResolver` through `registerAuthResolver`
  - calls `setPersonalDataSections(resolvePersonalDataSections(modules))`
  - calls `setAccountViews` with every module's `accountView`
- **`subscribe()`**: registers four domain-event handlers.
  - `USER_SETUP_REQUESTED`: loads the user through `accountUserService` and calls `requestAccountSetup`. The request is dropped if the user is gone.
  - `USER_DEACTIVATED`: `revokeFor('deactivation', userId)`.
  - `USER_DELETION_CANCELED`: `handleRestoredByStaff`.
  - `ACCOUNT_ANALYTICS_CONSENT_WITHDRAWN`: `resolveAnalyticsProvider().forget(userId)`.

## Relationships
- **`@kernel/registry`**: supplies the `AppModule` type and `resolvePersonalDataSections`. This module's own `onRegistered` hook uses them to build the export section list from every module's `personalData`.
- **`@kernel/authentication`**: `registerAuthResolver` installs the resolver the app's guards use.
- **`@kernel/events`**: `onDomainEvent` is used for the subscriptions.
- **`@infrastructure/observability/analytics`**: `resolveAnalyticsProvider().forget` is called when consent is withdrawn.
- **`./events`**: provides `ACCOUNT_ANALYTICS_CONSENT_WITHDRAWN`.
- **`@modules/users`** (plus `users/friends/account`): provides the `USER_*` events and `accountUserService`. The two modules share the User document.
- **`./config`, `./oauth/config`, `./session/config`**: provide the config slices.
- **`./consent-record`**: provides `termsVersion`.
- **`./rate-limits`**: provides `accountRateLimits`. **`./jobs`**: provides `accountJobs`. **`./routes`**: provides `router`.
- **`shared/rules/jobs.yaml`, `shared/rules/rate-limits.yaml`, `src/modules/access/module.ts`**: this file does not import or reference them.
- **`./services/*`**: provide revocation, account deletion, export, erasure ledger, sessions, reencryption and personal-data registry behavior.

## Notes
- The auth resolver is registered in `onRegistered`, not at import time. Importing the file, for example in a test, does not install it.
- The export route has no import-graph link to other modules. Each module declares `personalData`. This module resolves the list in `onRegistered` and passes it through `src/modules/account/services/personal-data-registry.ts`. The export worker only assembles what it is given.
- The header says `users` and `account` share the User document, and credentials stay on it on purpose. A schema change to it therefore has to be agreed in both modules.
- The module owns `accountexports`, `sessions`, `verificationtokens` and `erasureledgers`. The address book is in `addresses`.
- If the analytics `forget` call rejects, the dispatch fails. The outbox retries it and parks it `dead` with an alert.
- `USER_DEACTIVATED` revokes one-time links such as resets and email changes. Sessions are already ended by `users`' own save.
