---
source: src/modules/site/services/operator-identity.ts
source_sha256: 539ce7f00df686b26c5b3e5bfeb7d7988db588104e18b725fbff6df0bc74e6ba
context_sha256: f3de27b1a1c57f673f4f738e1b4be2c20a39d5b58ec71a6b385f7a1ccdbf708c
generated_at: 2026-12-14T12:13:54.198870+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/site/services/operator-identity.ts

## Purpose
Builds the site operator's legal identity (name, postal address, contact details) from the live `siteConfig` slice. This is the provider information a visitor is entitled to under e-Commerce Directive Art. 5(1) and GDPR Art. 13(1)(a). `GET /config` publishes it, and other modules print it.

## Key elements
- `operatorIdentity()` returns an `Operator`. It always includes `legalName`, `street`, `city`, `zip`, `country` and `email`. `vatNumber`, `tradeRegister`, `registrationNumber` and `phone` appear only when set. It throws `ConfigError` if a required variable is unset.
- `operatorIdentityIfSet()` returns the `Operator`, or `undefined` while any of the five required variables is unset.
- `requireOperator(owner)` returns a slice `check` function `(config, environment) => string[]`. It gives one problem message per unset required variable, in the form `"<VAR> is required with <owner>"`. A module uses it as a boot check when it can't run without an operator.
- `REQUIRED` (private) lists the five required variables: `NODE_LEGAL_NAME`, `NODE_LEGAL_STREET`, `NODE_LEGAL_CITY`, `NODE_LEGAL_ZIP` and `NODE_LEGAL_COUNTRY`.
- `requiredValue(name, value)` (private) throws `ConfigError` (`Invalid configuration (site): <name> is required`) when the value is `undefined`.

## Relationships
- `src/modules/site/config.ts` supplies `siteConfig`. It is called for live values in `operatorIdentity` and `operatorIdentityIfSet`. `requireOperator` reads the slice through its `readIn(environment)` method.
- `src/infrastructure/config/define.ts` supplies `ConfigError`.
- `src/infrastructure/adapters/config.ts` supplies `supportEmail()`, the fallback when `NODE_LEGAL_EMAIL` is unset.
- `src/infrastructure/config/store.ts` supplies the `Environment` type for the check signature.
- `src/types/index.ts` supplies the `Operator` type.
- Covered by `src/modules/site/tests/unit/operator-identity.test.ts`. The `src/modules/site/services/index.ts` and `src/modules/site/module.ts` neighbors sit in the same module, but this file doesn't import them.

## Notes
- `NODE_ENV=test` skips the boot check. `requiredValue` therefore throws instead of letting an unset variable become `undefined` on a legal notice.
- Optional fields are checked for truthiness, so an empty string is omitted. The required-field check in `operatorIdentityIfSet` and `requireOperator` tests only for `undefined`.
- `requireOperator` returns `[]` when `siteConfig.readIn` yields nothing. The comment says the site slice is itself misfit then, and reports that on its own.
