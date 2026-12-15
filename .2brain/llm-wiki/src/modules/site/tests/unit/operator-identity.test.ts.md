---
source: src/modules/site/tests/unit/operator-identity.test.ts
source_sha256: 54c486749d1e0ed19764623400090fc0ad21e1886e389e1a35599ed78d8737ee
context_sha256: 130c40d16803582c2b10d637b0b97dbb1574ec77f3b6272dd79cad3cd8776a9f
generated_at: 2026-12-14T12:14:19.019739+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/site/tests/unit/operator-identity.test.ts

## Purpose
Unit tests for the site module's operator identity: the legal entity details read live from `NODE_LEGAL_*` environment variables. They pin down that optional fields appear only when set, that the support address stands in for an unset legal email, and that boot never refuses for a missing operator. A module that sells must add the `requireOperator` check itself. Everything is a pure env read, so unit tests are enough.

## Key elements
- `REQUIRED`: a valid value for each of the five required variables (`NODE_LEGAL_NAME`, `NODE_LEGAL_STREET`, `NODE_LEGAL_CITY`, `NODE_LEGAL_ZIP`, `NODE_LEGAL_COUNTRY`).
- `REQUIRED_VARIABLES`: the keys of `REQUIRED`, cast with `as` because `Object.keys` returns `string[]`. Used to parameterise `it.each`.
- `withoutEnvironmentInThisFile([...])`: clears the five required variables plus `NODE_LEGAL_PHONE`, `NODE_LEGAL_VAT_NUMBER`, `NODE_LEGAL_TRADE_REGISTER`, `NODE_LEGAL_REGISTRATION_NUMBER`, `NODE_LEGAL_EMAIL` and `NODE_SUPPORT_EMAIL` for this file.
- `describe('the operator at boot')`: `assertModuleConfig([siteModule], [])` does not throw, either with no `NODE_LEGAL_*` at all or with the required fields but no phone.
- `describe('operatorIdentity')`:
  - Returns the required fields plus `email`, taken from `NODE_SUPPORT_EMAIL`, with no optional keys when those are unset.
  - Adds `phone`, `vatNumber`, `tradeRegister` and `registrationNumber` when set. `NODE_LEGAL_EMAIL` takes precedence over the support email.
  - Throws, naming the variable (for example `NODE_LEGAL_CITY`), when a required field is unset.
- `describe('operatorIdentityIfSet')`:
  - Returns `undefined` when none of the five are set.
  - Returns `undefined` when any single one is unset (`it.each` over `REQUIRED_VARIABLES`).
  - Equals `operatorIdentity()` when all five are set.
- `describe('requireOperator')`:
  - `requireOperator('the shop')(undefined, env)` returns one message per unset required variable, in order: `"<VAR> is required with the shop"`.
  - Returns `[]` when all five are set.

## Relationships
- `src/modules/site/services/operator-identity.ts`, re-exported through `src/modules/site/services/index.ts`: the source of `operatorIdentity`, `operatorIdentityIfSet` and `requireOperator` under test.
- `src/kernel/module-config.ts`: provides `assertModuleConfig`, which runs the boot-time config checks.
- `src/modules/site/module.ts`: the default export `siteModule` is the module passed to `assertModuleConfig`.
- `tests/support/environment.ts` (imported as `@tests/environment`): supplies `setEnvironment` and `withoutEnvironmentInThisFile` for controlling env variables.

## Notes
- `assertModuleConfig` short-circuits under `NODE_ENV=test`. The boot cases therefore call `setEnvironment({ NODE_ENV: 'development' })` first, or they would pass without checking anything.
- Passing `undefined` as a value to `setEnvironment` unsets that variable.
- `requireOperator` is called with `undefined` as its first argument and the env map as its second. Its exact signature is defined in the service, not here.
