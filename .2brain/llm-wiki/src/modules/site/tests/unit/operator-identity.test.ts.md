---
source: src/modules/site/tests/unit/operator-identity.test.ts
source_sha256: 54c486749d1e0ed19764623400090fc0ad21e1886e389e1a35599ed78d8737ee
context_sha256: 130c40d16803582c2b10d637b0b97dbb1574ec77f3b6272dd79cad3cd8776a9f
generated_at: 2026-12-14T08:21:03.039952+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/site/tests/unit/operator-identity.test.ts

## Purpose
Unit tests for the site module's operator identity: the legal entity details read live from `NODE_LEGAL_*` environment variables. They cover boot behavior (the site boots without an operator), the `operatorIdentity` and `operatorIdentityIfSet` readers, and the `requireOperator` check that a module selling goods or services adds. Only env reads are involved, so a unit suite is sufficient.

## Key elements
- `REQUIRED` — the five required variables (`NODE_LEGAL_NAME`, `NODE_LEGAL_STREET`, `NODE_LEGAL_CITY`, `NODE_LEGAL_ZIP`, `NODE_LEGAL_COUNTRY`), each with a valid sample value.
- `REQUIRED_VARIABLES` — the keys of `REQUIRED`, used to parametrise tests.
- `withoutEnvironmentInThisFile([...])` — clears the five required variables plus the optional ones (`NODE_LEGAL_PHONE`, `NODE_LEGAL_VAT_NUMBER`, `NODE_LEGAL_TRADE_REGISTER`, `NODE_LEGAL_REGISTRATION_NUMBER`, `NODE_LEGAL_EMAIL`) and `NODE_SUPPORT_EMAIL`.
- `describe('the operator at boot')` — `assertModuleConfig([siteModule], [])` does not throw with no `NODE_LEGAL_*` set, nor with the required fields set but no phone.
- `describe('operatorIdentity')`:
  - Returns the five required fields plus `email`, with optional fields omitted when unset.
  - `email` falls back to `NODE_SUPPORT_EMAIL`, and `NODE_LEGAL_EMAIL` takes precedence when set.
  - Optional fields appear as `phone`, `vatNumber`, `tradeRegister` and `registrationNumber` when set.
  - Throws, naming the variable (e.g. `NODE_LEGAL_CITY`), if a required field is unset.
- `describe('operatorIdentityIfSet')` — returns `undefined` with none set, or with any single required variable unset (`it.each`). With all five set it equals `operatorIdentity()`.
- `describe('requireOperator')` — `requireOperator('the shop')(undefined, env)` returns one problem string per unset required variable, in the form `"<VAR> is required with the shop"`. It returns `[]` when all five are set.

## Relationships
- `src/modules/site/services/operator-identity.ts`, re-exported through `src/modules/site/services/index.ts` — the code under test (`operatorIdentity`, `operatorIdentityIfSet`, `requireOperator`).
- `src/modules/site/module.ts` — `siteModule` is passed to `assertModuleConfig` in the boot tests.
- `src/kernel/module-config.ts` — provides `assertModuleConfig`.
- `tests/support/environment.ts` (imported as `@tests/environment`) — provides `setEnvironment` and `withoutEnvironmentInThisFile` for controlling env vars.

## Notes
- `assertModuleConfig` short-circuits under `NODE_ENV=test`, so the boot tests call `setEnvironment({ NODE_ENV: 'development' })` first.
- Setting a variable to `undefined` via `setEnvironment` is how tests "unset" it.
- `requireOperator` takes its environment as the second argument, so it is tested without touching `process.env`. The first argument is passed as `undefined` here.
