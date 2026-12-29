---
source: src/modules/account/consent-record.ts
source_sha256: 4c5c796e7a8282f7b0712dffceed0bd3a663e5cf21979016f701114bd848e89a
context_sha256: 1185fbc562a3901584acd44ae8cc2dae6f17bb1640de4f3b934b0edaf29b241e
generated_at: 2026-12-29T06:16:40.192254+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/consent-record.ts

## Purpose
Builds the consent-related fields stored on an account record: which version of the Terms is in force, when the terms were accepted, and the analytics-consent choice with its timestamp. These values let the controller later show who agreed to what, and when.

## Key elements
- `termsVersion()` returns the configured Terms label (`NODE_TERMS_VERSION`, default `1`) from `accountConfig()`. It is published so `GET /config` can print it (`app/config-routes.ts`).
- `termsAcceptance()` returns `{ termsAcceptedAt: new Date(), termsVersion }`, a record of accepting the terms now. Per its doc comment, it is stamped by signup, provider sign-in, and the first password set on a staff-created account.
- `analyticsAnswer(analyticsConsent)` takes the signup's optional checkbox value. If it is `undefined`, it returns `{}`. Otherwise it returns `{ analyticsConsent, analyticsConsentAt: new Date() }`.

## Relationships
- `config.ts`: imports `accountConfig` and reads `NODE_TERMS_VERSION` from it.
- `services/signup.ts`, `services/oauth.ts`, `services/password-reset.ts`: the likely callers of these helpers. The doc comments name signup, provider sign-in, and the first password set on a staff-created account as the places that stamp the terms record. The file itself doesn't show which service does which.
- `module.ts` and `services/index.ts` are graph neighbors, but this file shows no interaction with them.

## Notes
- The helpers are pure and have no storage access. They only return objects for the caller to merge into an account record.
- `analyticsAnswer` returns nothing when no choice was made. The comment says a banner choice may still apply in that case.
- Each call stamps `new Date()` at call time, and the terms version is read from config at call time.
- The module doc points to `docs/understand/data-protection.md#cookies-the-backend-sets`.
