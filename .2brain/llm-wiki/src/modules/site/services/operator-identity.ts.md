---
source: src/modules/site/services/operator-identity.ts
source_sha256: 539ce7f00df686b26c5b3e5bfeb7d7988db588104e18b725fbff6df0bc74e6ba
context_sha256: f3de27b1a1c57f673f4f738e1b4be2c20a39d5b58ec71a6b385f7a1ccdbf708c
generated_at: 2026-12-14T08:20:37.676798+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/site/services/operator-identity.ts

## Purpose
Builds the site operator's legal identity (name, postal address, contact details) from the live `siteConfig` slice. It exists to satisfy the provider-identity disclosure that visitors are entitled to (e-Commerce Directive Art. 5(1), GDPR Art. 13(1)(a)). `GET /config` publishes the result, and other modules print it.

## Key elements
- `operatorIdentity()` returns an `Operator`. It always includes `legalName`, `street`, `city`, `zip`, `country` and `email`. `vatNumber`, `tradeRegister`, `registrationNumber` and `phone` are included only when set. `email` is `NODE_LEGAL_EMAIL` if set, otherwise `supportEmail()`. It throws `ConfigError` if a required variable is unset.
- `operatorIdentityIfSet()` returns the identity if all five required variables are set, otherwise `undefined`.
- `requireOperator(owner)` returns a slice `check` function `(config, environment) => string[]`. It yields one message per unset required variable, in the form `"<NAME> is required with <owner>"`.
- `requiredValue(name, value)` is a private helper that throws `ConfigError` for an `undefined` value.
- `REQUIRED` is a private list of the five required variables: `NODE_LEGAL_NAME`, `NODE_LEGAL_STREET`, `NODE_LEGAL_CITY`, `NODE_LEGAL_ZIP` and `NODE_LEGAL_COUNTRY`.

## Relationships
- Reads `siteConfig` from `../config` (`src/modules/site/config.ts`) for the live configuration values. `requireOperator` also reads the slice for a given environment.
- Imports `ConfigError` from `src/infrastructure/config/define.ts` and the `Environment` type from `src/infrastructure/config/store.ts`.
- Imports `supportEmail` from `src/infrastructure/adapters/config.ts` as the fallback contact email.
- Imports the `Operator` type from `src/types/index.ts`.
- Re-exported through `src/modules/site/services/index.ts`, and the site module (`module.ts`) is its host. This page does not show how they use it.
- Covered by `src/modules/site/tests/unit/operator-identity.test.ts`.

## Notes
- `NODE_ENV=test` skips the boot check, so `operatorIdentity()` can meet unset required variables only there. The `requiredValue` guard turns that into a `ConfigError` instead of a silent `undefined` on a legal notice.
- In `requireOperator`, if the site slice cannot be read for the environment (the site slice itself is invalid), the check returns no problems. The site slice reports that failure itself.
- Optional fields are added by truthiness, so an empty string is omitted.
- `operatorIdentityIfSet()` tests `!== undefined`, so an empty string counts as set.
