---
source: src/modules/site/tests/contract/operator.contract.test.ts
source_sha256: ad81b11285ca101a761a4a1611d7e1d55208fff80e4c601bedb3aa6197dd8134
context_sha256: 82f62abeeceabe69f4a560a1b2e2453b67916eeed718668f2fd0239f9cec6cf9
generated_at: 2026-12-14T12:14:01.776041+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/site/tests/contract/operator.contract.test.ts

## Purpose
Contract tests for the `operator` member of the `GET /config` response. The member is published once the deployment sets the five required `NODE_LEGAL_*` variables. It is omitted until then, and it is never partially built.

## Key elements
- `REQUIRED`: the five required variables with valid values: `NODE_LEGAL_NAME`, `NODE_LEGAL_STREET`, `NODE_LEGAL_CITY`, `NODE_LEGAL_ZIP` and `NODE_LEGAL_COUNTRY`.
- `withoutEnvironmentInThisFile([...])`: clears the five required variables and the optional `NODE_LEGAL_PHONE`, `NODE_LEGAL_VAT_NUMBER`, `NODE_LEGAL_TRADE_REGISTER`, `NODE_LEGAL_REGISTRATION_NUMBER` and `NODE_LEGAL_EMAIL`, so each test starts with none of them set.
- `setupTestDb()`: sets up the test database for the suite.
- `beforeEach`: sets `NODE_SUPPORT_EMAIL`. This is the kernel's own member of `GET /config`, and the response is a 500 without it.
- `describe('GET /config operator')` has four cases:
  - **All five set plus phone:** the response is 200. `operator` equals `{ legalName, street, city, zip, country, email, phone }`, and `email` is only checked as `expect.any(String)`.
  - **Five set, optionals unset:** `operator` has no `phone` and no `vatNumber`.
  - **None of the five set:** the response is 200 and has no `operator` key.
  - **Only `NODE_LEGAL_CITY` unset:** the response is 200 and has no `operator` key, so a partial operator is never published.

## Relationships
- `@tests/contract` is imported for its side effects, to set up the contract-test environment. It is probably `tests/support/contract.ts`.
- `@tests/setup-test-db` provides `setupTestDb` (`tests/support/setup-test-db.ts`).
- `@tests/http` provides `api()`, which issues the `GET /config` requests (`tests/support/http.ts`).
- `@tests/environment` provides `setEnvironment` and `withoutEnvironmentInThisFile` (`tests/support/environment.ts`).
- `tests/support/api.ts` is a graph neighbor, but this file doesn't import it directly.

## Notes
- The `email` assertion only checks for a string. Where `operator.email` comes from isn't visible here, because `NODE_LEGAL_EMAIL` is cleared and `NODE_SUPPORT_EMAIL` is set.
- Setting `NODE_LEGAL_CITY: undefined` through `setEnvironment` is how a variable is unset mid-test.
