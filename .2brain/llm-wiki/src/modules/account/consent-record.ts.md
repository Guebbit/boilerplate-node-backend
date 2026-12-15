---
source: src/modules/account/consent-record.ts
source_sha256: 4c5c796e7a8282f7b0712dffceed0bd3a663e5cf21979016f701114bd848e89a
context_sha256: 947ad13a4458a2ab69770099099ac4cd79508255bfaf4c72f822811bb29dae91
generated_at: 2026-12-14T11:10:41.978224+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/consent-record.ts

## Purpose
Builds the consent-related fields stored on an account record: which version of the Terms was accepted and when, and the optional analytics-consent choice with its timestamp. These let the controller later show who agreed to what, and when.

## Key elements
- `termsVersion()` returns the configured Terms version label (`NODE_TERMS_VERSION`, `1` by default) from `accountConfig()`. It is published so `GET /config` can print it (`src/app/config-routes.ts`).
- `termsAcceptance()` returns `{ termsAcceptedAt: new Date(), termsVersion }`, which records acceptance now against the version in force. Per its doc comment, it is stamped by signup, provider sign-in, and the first password set on a staff-created account.
- `analyticsAnswer(analyticsConsent)` takes the signup's optional checkbox value. If it is `undefined`, it returns `{}` and records nothing. Otherwise it returns `{ analyticsConsent, analyticsConsentAt: new Date() }`.

## Relationships
- Imports `accountConfig` from `src/modules/account/config.ts` to read `NODE_TERMS_VERSION`.
- The neighbors `src/modules/account/services/signup.ts`, `src/modules/account/services/oauth.ts` and `src/modules/account/services/password-reset.ts` correspond to the flows the doc comment lists as stamping terms acceptance (signup, provider sign-in, first password set).
- The analytics answer is documented as coming from a signup.
- Also linked in the graph but not visible in this file: `src/modules/account/module.ts`, `src/modules/account/services/index.ts` and `scenarios/users.ts`.

## Notes
- An absent analytics choice means nobody was asked. Nothing is recorded, so a banner choice may still apply.
- The helpers are pure apart from reading the config and the current time. They return fields for the caller to merge into the record and do not persist anything themselves.
- The module's `@see` points to `docs/understand/data-protection.md#cookies-the-backend-sets`.
