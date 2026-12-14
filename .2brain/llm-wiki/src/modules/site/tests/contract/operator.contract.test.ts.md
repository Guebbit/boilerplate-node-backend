---
source: src/modules/site/tests/contract/operator.contract.test.ts
source_sha256: ad81b11285ca101a761a4a1611d7e1d55208fff80e4c601bedb3aa6197dd8134
context_sha256: e8a5927b554017039a0c9543309899c551e3b857c7a71268f7b189be35ca6911
generated_at: 2026-12-14T08:20:49.047019+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/site/tests/contract/operator.contract.test.ts

## Purpose
Contract tests for the `operator` member of the `GET /config` response. They check three behaviours: the operator is published once the five required `NODE_LEGAL_*` variables are set, it is omitted when they are not, and it is never published half-built.

## Key elements
- `REQUIRED`: constant holding the five required variables (`NODE_LEGAL_NAME`, `NODE_LEGAL_STREET`, `NODE_LEGAL_CITY`, `NODE_LEGAL_ZIP`, `NODE_LEGAL_COUNTRY`), each with a valid example value.
- `withoutEnvironmentInThisFile([...])`: clears the five required variables plus the optional `NODE_LEGAL_PHONE`, `NODE_LEGAL_VAT_NUMBER`, `NODE_LEGAL_TRADE_REGISTER`, `NODE_LEGAL_REGISTRATION_NUMBER` and `NODE_LEGAL_EMAIL`, so each test starts from a clean state.
- `setupTestDb()`: sets up the test database for the file.
- `beforeEach`: sets `NODE_SUPPORT_EMAIL`. The comment says this is the kernel's own member of `GET /config` and that the endpoint answers 500 without it.
- `describe('GET /config operator')` with four cases:
  - All five set, plus `NODE_LEGAL_PHONE`: returns 200 and `operator` equals `{ legalName, street, city, zip, country, email, phone }`. `email` is only asserted to be any string.
  - Only the five set: `operator` has no `phone` and no `vatNumber` property.
  - None set: returns 200 and the body has no `operator` property.
  - Five set, then `NODE_LEGAL_CITY` set to `undefined`: returns 200 and the body has no `operator` property.

## Relationships
- `tests/support/contract.ts`: imported for side effects via `@tests/contract`, which presumably provides the shared contract-test setup.
- `tests/support/environment.ts`: provides `setEnvironment` (sets or unsets env vars per test) and `withoutEnvironmentInThisFile` (clears the listed variables for this file).
- `tests/support/http.ts`: provides `api()`, the HTTP client used to call `GET /config`.
- `tests/support/setup-test-db.ts`: provides `setupTestDb`, called once at module level.

## Notes
- The "half-built" case is covered only for a missing city. The other four required variables are not tested individually.
- The first test expects `email` to be some string even though `NODE_LEGAL_EMAIL` is never set in the file. This suggests a fallback, possibly to `NODE_SUPPORT_EMAIL`, but the file does not confirm it.
